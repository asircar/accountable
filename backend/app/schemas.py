"""Pydantic models for each request and reply.

Request fields are all optional, so a missing field gets a plain-English message
from the rules rather than a generic one, and a PATCH can send only what changed."""

from __future__ import annotations

from datetime import date, datetime
from typing import Generic, Literal, TypeVar

from pydantic import BaseModel

Stage = Literal["new", "qualified", "proposal", "negotiation", "won", "lost"]
Status = Literal["lead", "qualified", "customer"]
LoggedKind = Literal["note", "call", "email"]
Kind = Literal["note", "call", "email", "stage_change"]
FollowUpState = Literal["overdue", "today", "soon", "later"]

T = TypeVar("T")


class Page(BaseModel, Generic[T]):
    items: list[T]
    total: int
    page: int
    page_size: int


# ---------- Requests ----------


class OrganizationIn(BaseModel):
    name: str | None = None
    website: str | None = None
    industry: str | None = None
    notes: str | None = None


class ContactIn(BaseModel):
    name: str | None = None
    email: str | None = None
    phone: str | None = None
    job_title: str | None = None
    organization_id: int | None = None
    status: Status | None = None


class DealIn(BaseModel):
    name: str | None = None
    organization_id: int | None = None
    main_contact_id: int | None = None
    stage: Stage | None = None
    value_cents: int | None = None
    probability: int | None = None
    close_date: date | None = None


class MoveIn(BaseModel):
    stage: Stage
    after_id: int | None = None
    before_id: int | None = None


class ActivityIn(BaseModel):
    kind: LoggedKind | None = None
    contact_id: int | None = None
    deal_id: int | None = None
    description: str | None = None
    occurred_at: datetime | None = None
    follow_up_date: date | None = None
    follow_up_done: bool | None = None


# ---------- Replies ----------


class Organization(BaseModel):
    id: int
    name: str
    website: str | None
    industry: str | None
    notes: str | None
    contact_count: int
    open_deal_count: int
    open_pipeline_cents: int
    created_at: datetime
    updated_at: datetime


class OrganizationDetail(Organization):
    deal_count: int
    open_expected_cents: int
    won_revenue_cents: int
    won_deal_count: int


class Contact(BaseModel):
    id: int
    name: str
    email: str | None
    phone: str | None
    job_title: str | None
    organization_id: int | None
    organization_name: str | None
    status: Status
    created_at: datetime
    updated_at: datetime


class ContactDetail(Contact):
    deal_count: int
    activity_count: int


class Person(BaseModel):
    id: int
    name: str


class Deal(BaseModel):
    id: int
    name: str
    organization_id: int | None
    organization_name: str | None
    main_contact_id: int | None
    main_contact_name: str | None
    main_contact_organization_id: int | None
    stage: Stage
    furthest_stage: Stage
    value_cents: int
    probability: int
    expected_cents: int
    close_date: date
    is_late: bool
    position: float
    created_at: datetime
    updated_at: datetime


class DealDetail(Deal):
    main_contact_mismatch: bool
    activity_count: int


class DealSaved(DealDetail):
    became_customer: Person | None = None


class TimelineEntry(BaseModel):
    id: int
    kind: Kind
    description: str
    from_stage: Stage | None
    to_stage: Stage | None
    occurred_at: datetime
    follow_up_date: date | None
    follow_up_done: bool
    follow_up_state: FollowUpState | None
    contact_id: int | None
    contact_name: str | None
    deal_id: int | None
    deal_name: str | None


class Timeline(BaseModel):
    items: list[TimelineEntry]
    next_before: str | None


class PipelineCard(BaseModel):
    id: int
    name: str
    stage: Stage
    value_cents: int
    probability: int
    close_date: date
    position: float
    is_late: bool
    organization_id: int | None
    organization_name: str | None
    main_contact_id: int | None
    main_contact_name: str | None


class Pipeline(BaseModel):
    items: list[PipelineCard]
    today: date
    closed_since: date


class MonthFigure(BaseModel):
    month: date
    revenue_cents: int
    deals_won: int


class StageFigure(BaseModel):
    stage: Stage
    count: int
    value_cents: int
    expected_cents: int


class FunnelStep(BaseModel):
    stage: Stage
    count: int
    value_cents: int
    share_from_previous: float | None


class Headline(BaseModel):
    revenue_this_month_cents: int
    revenue_last_month_cents: int
    deals_won_this_month: int
    deals_won_last_month: int
    open_pipeline_cents: int
    open_deal_count: int
    expected_cents: int


class Dashboard(BaseModel):
    today: date
    headline: Headline
    months: list[MonthFigure]
    pipeline: list[StageFigure]
    funnel: list[FunnelStep]
    follow_ups: list[TimelineEntry]
    recent: list[TimelineEntry]
