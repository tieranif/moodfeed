import base64
import hashlib
import hmac
import json
import logging
import os
import re
import secrets
import sys
import time
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
from fastapi import Cookie, Depends, FastAPI, File, HTTPException, Response, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from sqlalchemy import extract, func, inspect, text
from sqlalchemy.exc import SQLAlchemyError
from sqlalchemy.orm import Session, joinedload, selectinload

PROJECT_ROOT = Path(__file__).resolve().parents[1]
if str(PROJECT_ROOT) not in sys.path:
	sys.path.insert(0, str(PROJECT_ROOT))

from backend.database import Base, engine, get_db
from backend.models import Bookmark, Follow, MoodCheckin, Notification, Post, Reaction, Reply, Repost, User
from backend.schemas import (
	LoginRequest,
	MoodCheckinCreate,
	MoodCheckinOut,
	MoodMonthOut,
	MoodRecapOut,
	NotificationOut,
	PostCreate,
	PostOut,
	ProfileUpdate,
	RegisterRequest,
	ReplyCreate,
	ReplyOut,
	UserOut,
)
import moodfeed_detector


logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)
SESSION_SECRET = os.getenv("MOODFEED_SESSION_SECRET")
if not SESSION_SECRET:
	SESSION_SECRET = secrets.token_urlsafe(48)
	logger.warning("MOODFEED_SESSION_SECRET is unset; active sessions will expire when the server restarts.")
SESSION_TTL_SECONDS = 60 * 60 * 24 * 14
PASSWORD_ITERATIONS = 310_000
AVATAR_COLORS = {"lavender", "peach", "mint", "blue", "yellow"}
COOKIE_SECURE = os.getenv("MOODFEED_COOKIE_SECURE", "false").lower() == "true"
AVATAR_DIRECTORY = Path(__file__).resolve().parent / "uploads" / "avatars"
FRONTEND_ORIGINS = [
	origin.strip()
	for origin in os.getenv(
		"MOODFEED_FRONTEND_ORIGINS",
		"http://localhost:5173,http://127.0.0.1:5173",
	).split(",")
	if origin.strip()
]

app = FastAPI(title="MoodFeed API")
app.add_middleware(
	CORSMiddleware,
	allow_origins=FRONTEND_ORIGINS,
	allow_credentials=True,
	allow_methods=["GET", "POST", "PUT", "DELETE"],
	allow_headers=["Content-Type"],
)


def migrate_existing_schema():
	"""Add fields introduced after the original create-all schema."""
	inspector = inspect(engine)
	columns = {
		table: {column["name"] for column in inspector.get_columns(table)}
		for table in ("users", "posts", "mood_checkins")
	}
	timestamp_type = "TIMESTAMP WITH TIME ZONE" if engine.dialect.name == "postgresql" else "DATETIME"
	timestamp_default = "now()" if engine.dialect.name == "postgresql" else "CURRENT_TIMESTAMP"
	with engine.begin() as connection:
		new_columns = {
			"users": {
				"password_hash": "VARCHAR(256)",
				"display_name": "VARCHAR(80)",
				"bio": "VARCHAR(280) NOT NULL DEFAULT ''",
				"avatar_color": "VARCHAR(24) NOT NULL DEFAULT 'lavender'",
				"avatar_filename": "VARCHAR(80)",
				"created_at": f"{timestamp_type} NOT NULL DEFAULT {timestamp_default}",
			},
			"posts": {
				"created_at": f"{timestamp_type} NOT NULL DEFAULT {timestamp_default}",
			},
			"mood_checkins": {
				"user_id": "INTEGER REFERENCES users(id) ON DELETE CASCADE",
			},
		}
		for table, definitions in new_columns.items():
			for column, definition in definitions.items():
				if column not in columns[table]:
					connection.execute(text(f"ALTER TABLE {table} ADD COLUMN {column} {definition}"))
		connection.execute(text("UPDATE users SET display_name = username WHERE display_name IS NULL"))
		connection.execute(text(
			"CREATE INDEX IF NOT EXISTS ix_mood_checkins_user_id ON mood_checkins (user_id)"
		))


Base.metadata.create_all(bind=engine)
migrate_existing_schema()


def _b64encode(value: bytes) -> str:
	return base64.urlsafe_b64encode(value).decode("ascii").rstrip("=")


def _b64decode(value: str) -> bytes:
	return base64.urlsafe_b64decode(value + "=" * (-len(value) % 4))


def hash_password(password: str) -> str:
	salt = secrets.token_bytes(16)
	digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), salt, PASSWORD_ITERATIONS)
	return f"pbkdf2_sha256${PASSWORD_ITERATIONS}${_b64encode(salt)}${_b64encode(digest)}"


def verify_password(password: str, stored_hash: str | None) -> bool:
	if not stored_hash:
		return False
	try:
		algorithm, iterations, salt, expected = stored_hash.split("$", 3)
		if algorithm != "pbkdf2_sha256":
			return False
		digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), _b64decode(salt), int(iterations))
		return hmac.compare_digest(digest, _b64decode(expected))
	except (ValueError, TypeError):
		return False


def create_session_token(user_id: int) -> str:
	payload = _b64encode(json.dumps({
		"sub": user_id,
		"exp": int(time.time()) + SESSION_TTL_SECONDS,
	}, separators=(",", ":"), sort_keys=True).encode("utf-8"))
	signature = hmac.new(SESSION_SECRET.encode("utf-8"), payload.encode("ascii"), hashlib.sha256).digest()
	return f"{payload}.{_b64encode(signature)}"


def session_user_id(token: str) -> int:
	try:
		payload, signature = token.split(".", 1)
		expected = hmac.new(SESSION_SECRET.encode("utf-8"), payload.encode("ascii"), hashlib.sha256).digest()
		if not hmac.compare_digest(expected, _b64decode(signature)):
			raise ValueError("Invalid signature")
		claims = json.loads(_b64decode(payload))
		user_id = int(claims["sub"])
		if int(claims["exp"]) <= int(time.time()):
			raise ValueError("Expired session")
		return user_id
	except (ValueError, TypeError, KeyError, json.JSONDecodeError) as exc:
		raise HTTPException(status_code=401, detail="Please sign in again.") from exc


def get_current_user(
	session_token: str | None = Cookie(default=None, alias="moodfeed_session"),
	db: Session = Depends(get_db),
) -> User:
	if not session_token:
		raise HTTPException(status_code=401, detail="Sign in to continue.")
	user = db.get(User, session_user_id(session_token))
	if not user:
		raise HTTPException(status_code=401, detail="Account no longer exists.")
	return user


def user_data(user: User, db: Session, viewer: User | None = None) -> dict:
	followers_count = db.query(Follow).filter(Follow.followed_id == user.id).count()
	is_following = bool(
		viewer
		and db.query(Follow.id).filter(
			Follow.follower_id == viewer.id,
			Follow.followed_id == user.id,
		).first()
	)
	return {
		"id": user.id,
		"username": user.username,
		"display_name": user.display_name or user.username,
		"bio": user.bio or "",
		"avatar_color": user.avatar_color or "lavender",
		"avatar_url": f"/users/{user.id}/avatar?v={user.avatar_filename}" if user.avatar_filename else None,
		"followers_count": followers_count,
		"following": is_following,
	}


def serialize_reply(reply: Reply, db: Session, viewer: User) -> dict:
	shared_expression = None
	if reply.shared_checkin and reply.shared_checkin.user_id == reply.author_id:
		shared_expression = reply.shared_checkin.emotion
	return {
		"id": reply.id,
		"content": reply.content,
		"author": user_data(reply.author, db, viewer),
		"created_at": reply.created_at,
		"shared_expression": shared_expression,
	}


def serialize_post(post: Post, db: Session, viewer: User) -> dict:
	replies = sorted(post.replies, key=lambda reply: reply.created_at)
	return {
		"id": post.id,
		"content": post.content,
		"author": user_data(post.author, db, viewer),
		"created_at": post.created_at,
		"likes": len(post.reactions),
		"reposts": len(post.reposts),
		"replies_count": len(replies),
		"liked": any(reaction.user_id == viewer.id for reaction in post.reactions),
		"reposted": any(repost.user_id == viewer.id for repost in post.reposts),
		"bookmarked": any(bookmark.user_id == viewer.id for bookmark in post.bookmarks),
		"replies": [serialize_reply(reply, db, viewer) for reply in replies[-20:]],
	}


def notify(db: Session, recipient_id: int, actor_id: int, post_id: int, kind: str):
	if recipient_id != actor_id:
		db.add(Notification(recipient_id=recipient_id, actor_id=actor_id, post_id=post_id, kind=kind))


def clean_username(username: str) -> str:
	username = username.strip().lower()
	if not re.fullmatch(r"[a-z0-9_.]{3,24}", username):
		raise HTTPException(status_code=422, detail="Username must be 3–24 characters: letters, numbers, dots, or underscores.")
	return username


@app.post("/auth/register", response_model=UserOut, status_code=201)
def register(payload: RegisterRequest, response: Response, db: Session = Depends(get_db)):
	username = clean_username(payload.username)
	password = payload.password
	if len(password) < 10 or len(password) > 128:
		raise HTTPException(status_code=422, detail="Password must be between 10 and 128 characters.")
	display_name = payload.display_name.strip()
	if not display_name or len(display_name) > 80:
		raise HTTPException(status_code=422, detail="Display name must be between 1 and 80 characters.")
	if db.query(User.id).filter(User.username == username).first():
		raise HTTPException(status_code=409, detail="That username is already taken.")
	user = User(
		username=username,
		password_hash=hash_password(password),
		display_name=display_name,
	)
	db.add(user)
	db.commit()
	db.refresh(user)
	response.set_cookie(
		key="moodfeed_session",
		value=create_session_token(user.id),
		max_age=SESSION_TTL_SECONDS,
		httponly=True,
		secure=COOKIE_SECURE,
		samesite="lax",
		path="/",
	)
	return user_data(user, db, user)


@app.post("/auth/login", response_model=UserOut)
def login(payload: LoginRequest, response: Response, db: Session = Depends(get_db)):
	username = payload.username.strip().lower()
	user = db.query(User).filter(User.username == username).first()
	if not user or not verify_password(payload.password, user.password_hash):
		raise HTTPException(status_code=401, detail="Username or password is incorrect.")
	response.set_cookie(
		key="moodfeed_session",
		value=create_session_token(user.id),
		max_age=SESSION_TTL_SECONDS,
		httponly=True,
		secure=COOKIE_SECURE,
		samesite="lax",
		path="/",
	)
	return user_data(user, db, user)


@app.post("/auth/logout", status_code=204)
def logout(response: Response):
	response.delete_cookie("moodfeed_session", path="/", httponly=True, samesite="lax", secure=COOKIE_SECURE)


@app.get("/auth/me", response_model=UserOut)
def get_me(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
	return user_data(user, db, user)


@app.put("/users/me", response_model=UserOut)
def update_profile(
	payload: ProfileUpdate,
	user: User = Depends(get_current_user),
	db: Session = Depends(get_db),
):
	changes = payload.dict(exclude_unset=True)
	if "display_name" in changes:
		display_name = (changes["display_name"] or "").strip()
		if not display_name:
			raise HTTPException(status_code=422, detail="Display name cannot be empty.")
		user.display_name = display_name
	if "bio" in changes:
		user.bio = (changes["bio"] or "").strip()
	if "avatar_color" in changes:
		if changes["avatar_color"] not in AVATAR_COLORS:
			raise HTTPException(status_code=422, detail="Choose one of the available avatar colors.")
		user.avatar_color = changes["avatar_color"]
	db.commit()
	db.refresh(user)
	return user_data(user, db, user)


@app.post("/users/me/avatar", response_model=UserOut)
async def upload_avatar(
	file: UploadFile = File(...),
	user: User = Depends(get_current_user),
	db: Session = Depends(get_db),
):
	if file.content_type not in {"image/jpeg", "image/png", "image/webp"}:
		raise HTTPException(status_code=415, detail="Choose a JPEG, PNG, or WebP image.")
	contents = await file.read(2_000_001)
	if len(contents) > 2_000_000:
		raise HTTPException(status_code=413, detail="Avatar images must be 2 MB or smaller.")
	image = moodfeed_detector.cv2.imdecode(np.frombuffer(contents, np.uint8), moodfeed_detector.cv2.IMREAD_COLOR)
	if image is None:
		raise HTTPException(status_code=400, detail="That file is not a readable image.")
	height, width = image.shape[:2]
	if width > 4096 or height > 4096:
		raise HTTPException(status_code=413, detail="Avatar dimensions must be 4096 pixels or smaller.")
	if max(width, height) > 512:
		scale = 512 / max(width, height)
		image = moodfeed_detector.cv2.resize(
			image,
			(round(width * scale), round(height * scale)),
			interpolation=moodfeed_detector.cv2.INTER_AREA,
		)
	encoded_ok, encoded_image = moodfeed_detector.cv2.imencode(".jpg", image)
	if not encoded_ok:
		raise HTTPException(status_code=400, detail="Could not process that image.")
	AVATAR_DIRECTORY.mkdir(parents=True, exist_ok=True)
	filename = f"{user.id}-{secrets.token_hex(16)}.jpg"
	new_path = AVATAR_DIRECTORY / filename
	new_path.write_bytes(encoded_image.tobytes())
	old_filename = user.avatar_filename
	user.avatar_filename = filename
	try:
		db.commit()
	except SQLAlchemyError:
		db.rollback()
		new_path.unlink(missing_ok=True)
		raise
	db.refresh(user)
	if old_filename and Path(old_filename).name == old_filename:
		(AVATAR_DIRECTORY / old_filename).unlink(missing_ok=True)
	return user_data(user, db, user)


@app.get("/users/{user_id}/avatar")
def get_avatar(
	user_id: int,
	_user: User = Depends(get_current_user),
	db: Session = Depends(get_db),
):
	profile = db.get(User, user_id)
	if not profile or not profile.avatar_filename or Path(profile.avatar_filename).name != profile.avatar_filename:
		raise HTTPException(status_code=404, detail="Avatar not found.")
	avatar_path = AVATAR_DIRECTORY / profile.avatar_filename
	if not avatar_path.is_file():
		raise HTTPException(status_code=404, detail="Avatar not found.")
	return FileResponse(avatar_path, media_type="image/jpeg", headers={"Cache-Control": "private, max-age=3600"})


@app.get("/users/suggestions", response_model=list[UserOut])
def user_suggestions(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
	users = (
		db.query(User)
		.filter(User.id != user.id)
		.order_by(User.created_at.desc())
		.limit(10)
		.all()
	)
	return [user_data(person, db, user) for person in users]


@app.post("/users/{user_id}/follow")
def follow_user(user_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
	if user_id == user.id:
		raise HTTPException(status_code=400, detail="You can't follow yourself.")
	target = db.get(User, user_id)
	if not target:
		raise HTTPException(status_code=404, detail="Profile not found.")
	follow = db.query(Follow).filter(Follow.follower_id == user.id, Follow.followed_id == user_id).first()
	if follow:
		db.delete(follow)
		is_following = False
	else:
		db.add(Follow(follower_id=user.id, followed_id=user_id))
		is_following = True
	db.commit()
	return {"following": is_following}


def query_posts(db: Session, user: User, following_only: bool = False):
	query = db.query(Post).options(
		joinedload(Post.author),
		selectinload(Post.reactions),
		selectinload(Post.reposts),
		selectinload(Post.bookmarks),
		selectinload(Post.replies).joinedload(Reply.author),
		selectinload(Post.replies).joinedload(Reply.shared_checkin),
	)
	if following_only:
		followed_ids = db.query(Follow.followed_id).filter(Follow.follower_id == user.id)
		query = query.filter((Post.author_id == user.id) | Post.author_id.in_(followed_ids))
	return query.order_by(Post.created_at.desc(), Post.id.desc()).limit(100).all()


@app.get("/posts", response_model=list[PostOut])
def list_posts(
	scope: str = "for-you",
	user: User = Depends(get_current_user),
	db: Session = Depends(get_db),
):
	if scope not in {"for-you", "following"}:
		raise HTTPException(status_code=422, detail="Choose either the for-you or following feed.")
	return [serialize_post(post, db, user) for post in query_posts(db, user, scope == "following")]


@app.get("/search", response_model=list[PostOut])
def search_posts(
	q: str,
	user: User = Depends(get_current_user),
	db: Session = Depends(get_db),
):
	query = db.query(Post).filter(Post.content.ilike(f"%{q.strip()}%"))
	posts = query.options(
		joinedload(Post.author),
		selectinload(Post.reactions),
		selectinload(Post.reposts),
		selectinload(Post.bookmarks),
		selectinload(Post.replies).joinedload(Reply.author),
		selectinload(Post.replies).joinedload(Reply.shared_checkin),
	).order_by(Post.created_at.desc()).limit(50).all()
	return [serialize_post(post, db, user) for post in posts]


@app.post("/posts", response_model=PostOut, status_code=201)
def create_post(payload: PostCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
	content = payload.content.strip()
	if not content:
		raise HTTPException(status_code=422, detail="Write something before posting.")
	post = Post(content=content, author_id=user.id)
	db.add(post)
	db.commit()
	db.refresh(post)
	return serialize_post(post, db, user)


@app.delete("/posts/{post_id}", status_code=204)
def delete_post(post_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
	post = db.get(Post, post_id)
	if not post:
		raise HTTPException(status_code=404, detail="Thread not found.")
	if post.author_id != user.id:
		raise HTTPException(status_code=403, detail="You can only delete your own threads.")
	db.query(Notification).filter(Notification.post_id == post.id).delete(synchronize_session=False)
	db.delete(post)
	db.commit()


@app.post("/posts/{post_id}/like")
def toggle_like(post_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
	post = db.get(Post, post_id)
	if not post:
		raise HTTPException(status_code=404, detail="Thread not found.")
	reaction = db.query(Reaction).filter(
		Reaction.post_id == post_id,
		Reaction.user_id == user.id,
		Reaction.emoji == "❤️",
	).first()
	if reaction:
		db.delete(reaction)
		liked = False
	else:
		db.add(Reaction(post_id=post_id, user_id=user.id, emoji="❤️"))
		notify(db, post.author_id, user.id, post.id, "like")
		liked = True
	db.commit()
	return {"liked": liked}


@app.post("/posts/{post_id}/bookmark")
def toggle_bookmark(post_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
	post = db.get(Post, post_id)
	if not post:
		raise HTTPException(status_code=404, detail="Thread not found.")
	bookmark = db.query(Bookmark).filter(Bookmark.post_id == post_id, Bookmark.user_id == user.id).first()
	if bookmark:
		db.delete(bookmark)
		bookmarked = False
	else:
		db.add(Bookmark(post_id=post_id, user_id=user.id))
		bookmarked = True
	db.commit()
	return {"bookmarked": bookmarked}


@app.post("/posts/{post_id}/repost")
def toggle_repost(post_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
	post = db.get(Post, post_id)
	if not post:
		raise HTTPException(status_code=404, detail="Thread not found.")
	repost = db.query(Repost).filter(Repost.post_id == post_id, Repost.user_id == user.id).first()
	if repost:
		db.delete(repost)
		reposted = False
	else:
		db.add(Repost(post_id=post_id, user_id=user.id))
		reposted = True
	db.commit()
	return {"reposted": reposted}


@app.get("/bookmarks", response_model=list[PostOut])
def list_bookmarks(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
	posts = (
		db.query(Post)
		.join(Bookmark, Bookmark.post_id == Post.id)
		.filter(Bookmark.user_id == user.id)
		.options(
			joinedload(Post.author),
			selectinload(Post.reactions),
			selectinload(Post.reposts),
			selectinload(Post.bookmarks),
			selectinload(Post.replies).joinedload(Reply.author),
			selectinload(Post.replies).joinedload(Reply.shared_checkin),
		)
		.order_by(Bookmark.created_at.desc())
		.limit(100)
		.all()
	)
	return [serialize_post(post, db, user) for post in posts]


@app.post("/posts/{post_id}/replies", response_model=ReplyOut, status_code=201)
def create_reply(
	post_id: int,
	payload: ReplyCreate,
	user: User = Depends(get_current_user),
	db: Session = Depends(get_db),
):
	post = db.get(Post, post_id)
	if not post:
		raise HTTPException(status_code=404, detail="Thread not found.")
	content = payload.content.strip()
	if not content:
		raise HTTPException(status_code=422, detail="Write something before replying.")
	shared_checkin = None
	if payload.shared_checkin_id is not None:
		shared_checkin = db.get(MoodCheckin, payload.shared_checkin_id)
		if not shared_checkin or shared_checkin.user_id != user.id:
			raise HTTPException(status_code=404, detail="That expression check-in could not be found.")
	reply = Reply(
		content=content,
		post_id=post.id,
		author_id=user.id,
		shared_checkin_id=shared_checkin.id if shared_checkin else None,
	)
	db.add(reply)
	notify(db, post.author_id, user.id, post.id, "reply")
	db.commit()
	db.refresh(reply)
	return serialize_reply(reply, db, user)


@app.post("/detect")
async def detect_image(file: UploadFile = File(...)):
	contents = await file.read()
	try:
		arr = np.frombuffer(contents, np.uint8)
		img = moodfeed_detector.cv2.imdecode(arr, moodfeed_detector.cv2.IMREAD_COLOR)
		if img is None:
			raise ValueError("Could not decode image")
	except Exception as exc:
		raise HTTPException(status_code=400, detail=f"Invalid image data: {exc}") from exc
	try:
		detector = moodfeed_detector.get_detector()
		results = detector.detect_emotions(img)
	except Exception as exc:
		raise HTTPException(status_code=500, detail=f"Detection error: {exc}") from exc
	output = []
	for face in results:
		emotions = face.get("emotions", {})
		label, confidence = moodfeed_detector.dominant_expression(emotions) if emotions else (None, 0.0)
		output.append({
			"box": face.get("box"),
			"label": label,
			"confidence": float(confidence),
			"emotions": emotions,
		})
	return {"status": "ok", "faces": output}


@app.post("/check-ins", response_model=MoodCheckinOut, status_code=201)
def create_checkin(
	payload: MoodCheckinCreate,
	user: User = Depends(get_current_user),
	db: Session = Depends(get_db),
):
	emotion = payload.emotion.strip().lower()
	allowed_expressions = {"angry", "disgust", "fear", "happy", "sad", "surprise", "neutral"}
	if emotion not in allowed_expressions:
		raise HTTPException(status_code=422, detail="Choose an expression returned by the detector.")
	checkin = MoodCheckin(
		emotion=emotion,
		confidence=payload.confidence,
		note=payload.note.strip() if payload.note else None,
		user_id=user.id,
	)
	db.add(checkin)
	db.commit()
	db.refresh(checkin)
	return checkin


@app.get("/check-ins", response_model=list[MoodCheckinOut])
def list_checkins(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
	return (
		db.query(MoodCheckin)
		.filter(MoodCheckin.user_id == user.id)
		.order_by(MoodCheckin.created_at.desc())
		.limit(500)
		.all()
	)


@app.get("/check-ins/recap", response_model=MoodRecapOut)
def checkin_recap(
	year: int = datetime.now(timezone.utc).year,
	user: User = Depends(get_current_user),
	db: Session = Depends(get_db),
):
	if year < 2000 or year > datetime.now(timezone.utc).year:
		raise HTTPException(status_code=422, detail="Choose a year between 2000 and the current year.")
	checkins = (
		db.query(MoodCheckin)
		.filter(MoodCheckin.user_id == user.id, extract("year", MoodCheckin.created_at) == year)
		.order_by(MoodCheckin.created_at.asc())
		.all()
	)
	counts = {}
	month_expressions = {}
	for checkin in checkins:
		month = checkin.created_at.month
		counts[month] = counts.get(month, 0) + 1
		expressions = month_expressions.setdefault(month, {})
		expressions[checkin.emotion] = expressions.get(checkin.emotion, 0) + 1
	year_expressions = {}
	for expressions in month_expressions.values():
		for emotion, count in expressions.items():
			year_expressions[emotion] = year_expressions.get(emotion, 0) + count
	top_expression = max(year_expressions, key=year_expressions.get) if year_expressions else None
	months = []
	for month in range(1, 13):
		expressions = month_expressions.get(month, {})
		months.append(MoodMonthOut(
			month=month,
			count=counts.get(month, 0),
			top_expression=max(expressions, key=expressions.get) if expressions else None,
		))
	return MoodRecapOut(year=year, total_checkins=len(checkins), top_expression=top_expression, months=months)


@app.delete("/check-ins/{checkin_id}", status_code=204)
def delete_checkin(checkin_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
	checkin = db.query(MoodCheckin).filter(
		MoodCheckin.id == checkin_id,
		MoodCheckin.user_id == user.id,
	).first()
	if not checkin:
		raise HTTPException(status_code=404, detail="Expression check-in not found.")
	db.delete(checkin)
	db.commit()


@app.get("/notifications", response_model=list[NotificationOut])
def list_notifications(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
	notifications = (
		db.query(Notification)
		.filter(Notification.recipient_id == user.id)
		.order_by(Notification.created_at.desc())
		.limit(100)
		.all()
	)
	return [
		{
			"id": notification.id,
			"kind": notification.kind,
			"read": notification.read,
			"created_at": notification.created_at,
			"actor": user_data(db.get(User, notification.actor_id), db, user),
			"post_id": notification.post_id,
			"post_preview": (db.get(Post, notification.post_id).content[:160]),
		}
		for notification in notifications
	]


@app.post("/notifications/read")
def mark_notifications_read(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
	db.query(Notification).filter(
		Notification.recipient_id == user.id,
		Notification.read.is_(False),
	).update({Notification.read: True}, synchronize_session=False)
	db.commit()
	return {"status": "ok"}


@app.on_event("startup")
def warm_detector():
	try:
		moodfeed_detector.get_detector()
		logger.info("Detector warmed on startup")
	except Exception as exc:
		logger.warning("Detector warm failed: %s", exc)
