from datetime import datetime, timezone

from sqlalchemy import (
	Boolean,
	Column,
	DateTime,
	Float,
	ForeignKey,
	Integer,
	String,
	Text,
	UniqueConstraint,
)
from sqlalchemy.orm import relationship

from backend.database import Base


def utc_now():
	return datetime.now(timezone.utc)


class User(Base):
	__tablename__ = "users"
	id = Column(Integer, primary_key=True, index=True)
	username = Column(String, unique=True, index=True, nullable=False)
	password_hash = Column(String(256), nullable=True)
	display_name = Column(String(80), nullable=True)
	bio = Column(String(280), nullable=False, default="")
	avatar_color = Column(String(24), nullable=False, default="lavender")
	avatar_filename = Column(String(80), nullable=True)
	created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

	posts = relationship("Post", back_populates="author")
	reactions = relationship("Reaction", back_populates="user")
	checkins = relationship("MoodCheckin", back_populates="user")


class Post(Base):
	__tablename__ = "posts"
	id = Column(Integer, primary_key=True, index=True)
	title = Column(String, index=True, nullable=True)
	content = Column(Text, nullable=False)
	author_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
	created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

	author = relationship("User", back_populates="posts")
	reactions = relationship("Reaction", back_populates="post", cascade="all, delete-orphan")
	reposts = relationship("Repost", back_populates="post", cascade="all, delete-orphan")
	replies = relationship("Reply", back_populates="post", cascade="all, delete-orphan")
	bookmarks = relationship("Bookmark", back_populates="post", cascade="all, delete-orphan")


class Reaction(Base):
	__tablename__ = "reactions"
	__table_args__ = (UniqueConstraint("user_id", "post_id", "emoji", name="uq_reaction_user_post_emoji"),)
	id = Column(Integer, primary_key=True, index=True)
	emoji = Column(String, index=True, nullable=False)
	post_id = Column(Integer, ForeignKey("posts.id", ondelete="CASCADE"), nullable=False)
	user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)

	post = relationship("Post", back_populates="reactions")
	user = relationship("User", back_populates="reactions")


class Repost(Base):
	__tablename__ = "reposts"
	__table_args__ = (UniqueConstraint("user_id", "post_id", name="uq_repost_user_post"),)
	id = Column(Integer, primary_key=True, index=True)
	user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
	post_id = Column(Integer, ForeignKey("posts.id", ondelete="CASCADE"), nullable=False)
	created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

	post = relationship("Post", back_populates="reposts")


class MoodCheckin(Base):
	__tablename__ = "mood_checkins"
	id = Column(Integer, primary_key=True, index=True)
	emotion = Column(String, nullable=False)
	confidence = Column(Float, nullable=False)
	note = Column(Text, nullable=True)
	created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
	user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=True, index=True)

	user = relationship("User", back_populates="checkins")


class Reply(Base):
	__tablename__ = "replies"
	id = Column(Integer, primary_key=True, index=True)
	content = Column(Text, nullable=False)
	post_id = Column(Integer, ForeignKey("posts.id", ondelete="CASCADE"), nullable=False, index=True)
	author_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
	shared_checkin_id = Column(Integer, ForeignKey("mood_checkins.id", ondelete="SET NULL"), nullable=True)
	created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

	post = relationship("Post", back_populates="replies")
	author = relationship("User")
	shared_checkin = relationship("MoodCheckin")


class Bookmark(Base):
	__tablename__ = "bookmarks"
	__table_args__ = (UniqueConstraint("user_id", "post_id", name="uq_bookmark_user_post"),)
	id = Column(Integer, primary_key=True, index=True)
	user_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
	post_id = Column(Integer, ForeignKey("posts.id", ondelete="CASCADE"), nullable=False)
	created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)

	post = relationship("Post", back_populates="bookmarks")


class Follow(Base):
	__tablename__ = "follows"
	__table_args__ = (UniqueConstraint("follower_id", "followed_id", name="uq_follow_pair"),)
	id = Column(Integer, primary_key=True, index=True)
	follower_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
	followed_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
	created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)


class Notification(Base):
	__tablename__ = "notifications"
	id = Column(Integer, primary_key=True, index=True)
	recipient_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False, index=True)
	actor_id = Column(Integer, ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
	post_id = Column(Integer, ForeignKey("posts.id", ondelete="CASCADE"), nullable=False)
	kind = Column(String(16), nullable=False)
	read = Column(Boolean, nullable=False, default=False)
	created_at = Column(DateTime(timezone=True), default=utc_now, nullable=False)
