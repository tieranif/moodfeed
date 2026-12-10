from datetime import datetime
from typing import Optional

from pydantic import BaseModel, Field


class RegisterRequest(BaseModel):
	username: str = Field(min_length=3, max_length=24)
	password: str = Field(min_length=10, max_length=128)
	display_name: str = Field(min_length=1, max_length=80)


class LoginRequest(BaseModel):
	username: str = Field(min_length=3, max_length=24)
	password: str = Field(min_length=1, max_length=128)


class UserOut(BaseModel):
	id: int
	username: str
	display_name: str
	bio: str
	avatar_color: str
	avatar_url: Optional[str] = None
	followers_count: int = 0
	following: bool = False


class ProfileUpdate(BaseModel):
	display_name: Optional[str] = Field(default=None, max_length=80)
	bio: Optional[str] = Field(default=None, max_length=280)
	avatar_color: Optional[str] = None


class PostCreate(BaseModel):
	content: str = Field(min_length=1, max_length=500)


class ReplyCreate(BaseModel):
	content: str = Field(min_length=1, max_length=500)
	shared_checkin_id: Optional[int] = None


class ReplyOut(BaseModel):
	id: int
	content: str
	author: UserOut
	created_at: datetime
	shared_expression: Optional[str] = None


class PostOut(BaseModel):
	id: int
	content: str
	author: UserOut
	created_at: datetime
	likes: int
	reposts: int
	replies_count: int
	liked: bool
	reposted: bool
	bookmarked: bool
	replies: list[ReplyOut] = Field(default_factory=list)


class MoodCheckinCreate(BaseModel):
	emotion: str
	confidence: float = Field(ge=0, le=1)
	note: Optional[str] = Field(default=None, max_length=500)


class MoodCheckinOut(BaseModel):
	id: int
	emotion: str
	confidence: float
	note: Optional[str] = None
	created_at: datetime


class MoodMonthOut(BaseModel):
	month: int
	count: int
	top_expression: Optional[str] = None


class MoodRecapOut(BaseModel):
	year: int
	total_checkins: int
	top_expression: Optional[str] = None
	months: list[MoodMonthOut]


class NotificationOut(BaseModel):
	id: int
	kind: str
	read: bool
	created_at: datetime
	actor: UserOut
	post_id: int
	post_preview: str
