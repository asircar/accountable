"""The sample data (SEED-1 to SEED-5).

A B2B software company that sells subscriptions and services to other businesses.
The data is the same every time, from a fixed random seed, apart from being dated
relative to today. It follows the app's own rules: each deal's stage changes lead
to its stage, won deals' main contacts are customers, and every main contact works
at their deal's organization.

    uv run python -m backend.app.seed           the sample data (npm run seed)
    uv run python -m backend.app.seed --large   the large data set for the performance tests
"""

from __future__ import annotations

import argparse
import random
from dataclasses import dataclass, field
from datetime import date, datetime, time, timedelta
from itertools import pairwise
from typing import Any

from sqlalchemy import Connection, Engine, delete, insert

from backend.app import clock, db
from backend.app.rules import (
    FUNNEL_STAGES,
    OPEN_STAGES,
    USUAL_PROBABILITY,
    add_months,
    furthest_stage,
    month_start,
    moved_description,
)

INDUSTRIES = {
    "Logistics": [
        "Northgate Logistics",
        "Bluewater Shipping",
        "Redcliff Freight",
        "Pinecrest Distribution",
        "Ironbridge Haulage",
    ],
    "Healthcare": [
        "Fernwood Health",
        "Clearview Clinics",
        "Maple Grove Medical",
        "Silverline Care",
        "Brookside Dental Group",
    ],
    "Retail": ["Fernhill Outfitters", "Copperleaf Home", "Lantern & Co", "Willow Lane Grocers", "Summit Sports Supply"],
    "Financial services": [
        "Cobalt Insurance",
        "Granite Credit Union",
        "Meridian Wealth",
        "Oakmont Lending",
        "Keystone Payments",
    ],
    "Manufacturing": [
        "Atlas Precision Parts",
        "Brightwave Plastics",
        "Ridgeway Tools",
        "Sterling Fabrication",
        "Hollow Creek Foods",
    ],
    "Education": [
        "Westfield Academy Trust",
        "Lakeshore College",
        "Bright Path Tutoring",
        "Riverside School District",
        "Elmwood Learning",
    ],
    "Hospitality": [
        "Seabreeze Hotels",
        "Juniper Kitchen Group",
        "Starlight Cinemas",
        "Harborview Resorts",
        "Tidewater Events",
    ],
    "Construction": [
        "Stonegate Builders",
        "Cedar Ridge Homes",
        "Bluestone Civil",
        "Parkline Architects",
        "Quarry Hill Contractors",
    ],
}
INDUSTRY_NOUNS = {
    "Logistics": ["Logistics", "Freight", "Shipping"],
    "Healthcare": ["Health", "Clinics", "Medical"],
    "Retail": ["Outfitters", "Home", "Market"],
    "Financial services": ["Insurance", "Lending", "Payments"],
    "Manufacturing": ["Precision", "Plastics", "Fabrication"],
    "Education": ["Academy", "College", "Learning"],
    "Hospitality": ["Hotels", "Resorts", "Kitchens"],
    "Construction": ["Builders", "Homes", "Civil"],
}
PREFIXES = [
    "Alder",
    "Amber",
    "Arrow",
    "Aspen",
    "Beacon",
    "Birch",
    "Bramble",
    "Canyon",
    "Cascade",
    "Clover",
    "Coral",
    "Crescent",
    "Crown",
    "Delta",
    "Driftwood",
    "Eagle",
    "Ember",
    "Evergreen",
    "Falcon",
    "Foxglove",
    "Garnet",
    "Glacier",
    "Golden",
    "Harbor",
    "Hawthorn",
    "Heron",
    "Highland",
    "Horizon",
    "Indigo",
    "Ivy",
    "Jasper",
    "Kestrel",
    "Laurel",
    "Linden",
    "Lodestar",
    "Marble",
    "Meadow",
    "Mesa",
    "Mill",
    "Monarch",
    "Moss",
    "Nimbus",
    "Oak",
    "Orchard",
    "Osprey",
    "Pacific",
    "Pebble",
    "Pioneer",
    "Prairie",
    "Quartz",
    "Raven",
    "Redwood",
    "Ridge",
    "River",
    "Rowan",
    "Saffron",
    "Sage",
    "Sequoia",
    "Shoreline",
    "Sierra",
    "Slate",
    "Sparrow",
    "Spruce",
    "Sunrise",
    "Thistle",
    "Timber",
    "Topaz",
    "Trident",
    "Valley",
    "Vantage",
    "Willow",
]
DESCRIPTIONS = {
    "Logistics": "Regional freight and warehousing. Runs depots in several states.",
    "Healthcare": "Clinics and care services. Strict about data protection and uptime.",
    "Retail": "Stores and online shop. Busy season from October to December.",
    "Financial services": "Regulated, with long approval cycles and a security review for every vendor.",
    "Manufacturing": "Factories running shifts around the clock. Values reliability over features.",
    "Education": "Schools and colleges. Budgets are set once a year, in spring.",
    "Hospitality": "Hotels, venues and restaurants across several sites.",
    "Construction": "Builders and contractors working project by project.",
}
FIRST_NAMES = [
    "Dana",
    "Marcus",
    "Priya",
    "Owen",
    "Sofia",
    "Jamal",
    "Elena",
    "Theo",
    "Aisha",
    "Ben",
    "Carmen",
    "Diego",
    "Grace",
    "Hiro",
    "Ines",
    "Jonah",
    "Kara",
    "Liam",
    "Maya",
    "Nate",
    "Olivia",
    "Pablo",
    "Quinn",
    "Rosa",
    "Sam",
    "Tara",
    "Umar",
    "Vera",
    "Wes",
    "Yara",
    "Zoe",
    "Alex",
    "Bianca",
    "Caleb",
    "Dev",
    "Erin",
    "Felix",
    "Gemma",
    "Hannah",
    "Ivan",
    "Jade",
    "Kofi",
    "Lena",
    "Mateo",
    "Nora",
    "Omar",
    "Paige",
    "Ravi",
    "Selin",
    "Toby",
    "Uma",
    "Victor",
    "Wren",
    "Ximena",
    "Yusuf",
    "Zara",
    "Amir",
    "Chloe",
    "Ethan",
    "Leah",
    "Noah",
    "Ruth",
    "Simone",
    "Tomas",
]
LAST_NAMES = [
    "Ortiz",
    "Chen",
    "Patel",
    "Brennan",
    "Rossi",
    "Okafor",
    "Novak",
    "Fischer",
    "Haddad",
    "Kim",
    "Lopez",
    "Silva",
    "Murphy",
    "Tanaka",
    "Moreau",
    "Abrams",
    "Larsen",
    "Walsh",
    "Iyer",
    "Cohen",
    "Bauer",
    "Duarte",
    "Ellison",
    "Fontaine",
    "Gallagher",
    "Hughes",
    "Ibrahim",
    "Jensen",
    "Kowalski",
    "Lindqvist",
    "Mendes",
    "Nakamura",
    "O'Neill",
    "Petrov",
    "Quintero",
    "Ramirez",
    "Sato",
    "Thompson",
    "Usman",
    "Vargas",
    "Whitaker",
    "Xu",
    "Yilmaz",
    "Zimmer",
    "Adler",
    "Bishop",
    "Castro",
    "Dawson",
    "Esposito",
    "Ford",
    "Grant",
    "Holm",
    "Ivers",
    "Joshi",
    "Keller",
    "Lam",
    "Marsh",
    "Nguyen",
    "Osei",
    "Price",
    "Reyes",
    "Stone",
    "Torres",
    "Vance",
]
JOB_TITLES = [
    "Head of Operations",
    "Operations Manager",
    "IT Director",
    "CFO",
    "Finance Manager",
    "Procurement Lead",
    "COO",
    "CEO",
    "Head of Sales",
    "Sales Operations Manager",
    "Customer Success Lead",
    "Office Manager",
    "Systems Administrator",
    "VP of Engineering",
    "Head of Finance",
    "Regional Manager",
    "Project Manager",
    "Data Analyst",
    "Head of People",
    "Purchasing Manager",
]
SUBSCRIPTIONS = [
    ("platform subscription", 18_000, 150_000),
    ("annual renewal", 12_000, 120_000),
    ("seat expansion", 8_000, 60_000),
    ("analytics add-on", 6_000, 40_000),
    ("multi-site rollout", 40_000, 150_000),
]
SERVICES = [
    ("onboarding services", 5_000, 30_000),
    ("integration project", 10_000, 60_000),
    ("data migration", 8_000, 45_000),
    ("training package", 5_000, 18_000),
    ("services retainer", 12_000, 48_000),
    ("claims analytics", 20_000, 90_000),
]
NOTES = [
    "Prefers email to calls. Decisions go through {first} and the finance team.",
    "Asked for a summary of the security review before the next meeting.",
    "Shared their current spreadsheet setup. About {n} people use it every day.",
    "Budget is confirmed for this year. Next year's is still open.",
    "Wants a pilot with one team before a wider rollout.",
    "Comparing us with two other vendors. Price matters, but so does support.",
    "Mentioned their contract with the current provider ends in {month}.",
    "Interested in the reporting features more than anything else.",
    "Their IT team needs single sign-on before they can sign.",
    "Happy with the onboarding so far. Asked about adding more seats.",
]
CALLS = [
    "Intro call. Walked through the platform and how pricing works.",
    "Call with {first} about the rollout plan for the {site} team.",
    "Discovery call. They track about {n} customers in spreadsheets today.",
    "Pricing call. They asked for a three-year option.",
    "Check-in call. The pilot is going well, and two more teams want in.",
    "Call to go over the contract terms with their legal team.",
    "Quarterly review. Usage is up, and they want the analytics add-on.",
    "Call about the integration with their accounting system.",
    "Short call to confirm the start date and who's in the training.",
    "Call with finance about the invoice schedule.",
]
EMAILS = [
    "Sent the proposal with the price for {n} seats.",
    "Sent the revised quote with the multi-year discount.",
    "Emailed the security questionnaire answers.",
    "Sent a recap of the demo and the next steps.",
    "Replied to questions about data import and export.",
    "Sent the case study from a customer in the same industry.",
    "Emailed the onboarding plan and the training dates.",
    "Followed up on the signed order form.",
    "Sent the renewal reminder with this year's usage figures.",
    "Shared the draft statement of work for the services.",
]
TASKS = [
    "Send the revised proposal with the three-year price",
    "Call {first} to confirm the start date",
    "Book the demo for the {site} team",
    "Chase the signed order form",
    "Send the security review answers",
    "Follow up on the pilot results",
    "Check in after the first month of use",
    "Confirm the number of seats for the renewal",
    "Send the statement of work for sign-off",
    "Set up the kickoff meeting with their IT team",
    "Ask finance about the purchase order",
    "Share the training schedule",
]
SITES = ["Denver", "Austin", "Boston", "Chicago", "Seattle", "Atlanta", "Phoenix", "Portland", "Columbus", "Raleigh"]
MONTH_NAMES = [
    "January",
    "February",
    "March",
    "April",
    "May",
    "June",
    "July",
    "August",
    "September",
    "October",
    "November",
    "December",
]
AREA_CODES = ["212", "312", "415", "512", "617", "303", "206", "404", "602", "919", "614", "503"]


@dataclass(frozen=True)
class Scale:
    organizations: int
    leads_without_org: int
    contacts_per_org: tuple[int, int]
    open_deals: dict[str, int]
    won: int
    lost: int
    late: int
    logged: int
    follow_ups_today: int
    follow_ups_soon: int
    overdue: int
    later: int
    done: int


SAMPLE = Scale(
    organizations=40,
    leads_without_org=10,
    contacts_per_org=(3, 5),
    open_deals={"new": 14, "qualified": 12, "proposal": 10, "negotiation": 8},
    won=48,
    lost=28,
    late=4,
    logged=400,
    follow_ups_today=2,
    follow_ups_soon=6,
    overdue=5,
    later=6,
    done=40,
)
LARGE = Scale(
    organizations=600,
    leads_without_org=200,
    contacts_per_org=(7, 9),
    open_deals={"new": 150, "qualified": 130, "proposal": 125, "negotiation": 95},
    won=1000,
    lost=500,
    late=40,
    logged=14_400,
    follow_ups_today=5,
    follow_ups_soon=20,
    overdue=10,
    later=20,
    done=400,
)


@dataclass
class Plan:
    """The rows to insert, built in memory first."""

    organizations: list[dict[str, Any]] = field(default_factory=list)
    contacts: list[dict[str, Any]] = field(default_factory=list)
    deals: list[dict[str, Any]] = field(default_factory=list)
    activities: list[dict[str, Any]] = field(default_factory=list)


class Builder:
    def __init__(self, scale: Scale, now: datetime):
        self.scale = scale
        self.now = now
        self.today = now.date()
        self.rng = random.Random(20261125)
        self.plan = Plan()
        self.contacts_by_org: dict[int, list[dict[str, Any]]] = {}

    # ---------- Times ----------

    def at(self, day: date, rng_time: bool = True) -> datetime:
        """A working-hours time on a day, never later than now."""
        if rng_time:
            moment = datetime.combine(
                day, time(self.rng.randint(8, 17), self.rng.choice((0, 10, 15, 20, 30, 40, 45, 50)))
            )
        else:
            moment = datetime.combine(day, time(9, 0))
        latest = self.now - timedelta(minutes=10)
        return min(moment, latest)

    def days_ago(self, n: int) -> date:
        return self.today - timedelta(days=n)

    # ---------- Organizations and contacts ----------

    def organization_names(self) -> list[tuple[str, str]]:
        curated = [(name, industry) for industry, names in INDUSTRIES.items() for name in names]
        if self.scale.organizations <= len(curated):
            return curated[: self.scale.organizations]
        names = list(curated)
        taken = {n for n, _ in names}
        combos = [(f"{p} {noun}", ind) for p in PREFIXES for ind, nouns in INDUSTRY_NOUNS.items() for noun in nouns]
        self.rng.shuffle(combos)
        for name, industry in combos:
            if len(names) >= self.scale.organizations:
                break
            if name not in taken:
                names.append((name, industry))
                taken.add(name)
        return names

    def build_organizations(self) -> None:
        for index, (name, industry) in enumerate(self.organization_names(), start=1):
            created = self.at(self.days_ago(self.rng.randint(200, 720)))
            domain = "".join(ch for ch in name.lower() if ch.isalnum()) + ".com"
            self.plan.organizations.append(
                {
                    "id": index,
                    "name": name,
                    "website": f"https://{domain}",
                    "industry": industry,
                    "notes": DESCRIPTIONS[industry] if self.rng.random() < 0.7 else None,
                    "created_at": created,
                    "updated_at": created,
                }
            )

    def person(self) -> tuple[str, str]:
        return self.rng.choice(FIRST_NAMES), self.rng.choice(LAST_NAMES)

    def phone(self) -> str:
        return f"({self.rng.choice(AREA_CODES)}) 555-01{self.rng.randint(0, 99):02d}"

    def build_contacts(self) -> None:
        next_id = 1
        for org in self.plan.organizations:
            domain = org["website"].removeprefix("https://")
            count = self.rng.randint(*self.scale.contacts_per_org)
            people = []
            for _ in range(count):
                first, last = self.person()
                slug = "".join(ch for ch in last.lower() if ch.isalpha())
                created = self.at(self.days_ago(self.rng.randint(30, 600)))
                contact = {
                    "id": next_id,
                    "name": f"{first} {last}",
                    "email": f"{first.lower()}.{slug}@{domain}",
                    "phone": self.phone() if self.rng.random() < 0.85 else None,
                    "job_title": self.rng.choice(JOB_TITLES),
                    "organization_id": org["id"],
                    "status": self.rng.choices(("lead", "qualified", "customer"), weights=(35, 35, 30))[0],
                    "created_at": created,
                    "updated_at": created,
                }
                next_id += 1
                people.append(contact)
                self.plan.contacts.append(contact)
            self.contacts_by_org[org["id"]] = people
        for _ in range(self.scale.leads_without_org):
            first, last = self.person()
            slug = "".join(ch for ch in last.lower() if ch.isalpha())
            created = self.at(self.days_ago(self.rng.randint(1, 60)))
            self.plan.contacts.append(
                {
                    "id": next_id,
                    "name": f"{first} {last}",
                    "email": f"{first.lower()}.{slug}@{self.rng.choice(('gmail.com', 'outlook.com'))}",
                    "phone": self.phone() if self.rng.random() < 0.5 else None,
                    "job_title": self.rng.choice(JOB_TITLES) if self.rng.random() < 0.5 else None,
                    "organization_id": None,
                    "status": "lead",
                    "created_at": created,
                    "updated_at": created,
                }
            )
            next_id += 1

    # ---------- Deals and their histories ----------

    def deal_name_and_value(self, org: dict[str, Any], used: set[str]) -> tuple[str, int]:
        short = org["name"].split()[0]
        for _ in range(20):
            label, low, high = self.rng.choice(SUBSCRIPTIONS if self.rng.random() < 0.6 else SERVICES)
            name = f"{short} {label}"
            if name not in used or len(used) > 400:
                break
        used.add(name)
        value = self.rng.randint(low, high) // 500 * 500
        return name, max(5_000, min(150_000, value)) * 100

    def path_to(self, stage: str) -> list[str]:
        """The stages a deal went through, from New to `stage`. Some skip a step."""
        if stage == "new":
            return ["new"]
        if stage == "lost":
            reached = self.rng.choices(OPEN_STAGES, weights=(25, 35, 25, 15))[0]
            return [*self.path_to(reached), "lost"]
        steps = list(FUNNEL_STAGES[: FUNNEL_STAGES.index(stage) + 1])
        if len(steps) > 2 and self.rng.random() < 0.15:
            steps.pop(self.rng.randint(1, len(steps) - 2))
        return steps

    def closed_dates(self, count: int, recent: int, this_month: int) -> list[date]:
        """Close dates for won or lost deals: some this month (between the first and
        today), some in the last 30 days, the rest over the past 12 months."""
        dates = [self.days_ago(self.rng.randint(0, self.today.day - 1)) for _ in range(this_month)]
        dates += [self.days_ago(self.rng.randint(0, 29)) for _ in range(recent)]
        # The rest spread evenly over the 11 months before this one, so every month
        # of the revenue chart has deals in it.
        this_month_start = month_start(self.today)
        for i in range(count - len(dates)):
            first = add_months(this_month_start, -(1 + i % 11))
            last = add_months(first, 1) - timedelta(days=1)
            dates.append(first + timedelta(days=self.rng.randint(0, (last - first).days)))
        return dates

    def build_deals(self) -> None:
        scale = self.scale
        orgs = self.plan.organizations
        used_names: set[str] = set()
        specs: list[tuple[str, date]] = []
        for stage, count in scale.open_deals.items():
            for _ in range(count):
                specs.append((stage, self.today + timedelta(days=self.rng.randint(5, 120))))
        # A few open deals running late.
        late_slots = [i for i, (stage, _) in enumerate(specs) if stage in ("qualified", "proposal", "negotiation")]
        for i in self.rng.sample(late_slots, scale.late):
            specs[i] = (specs[i][0], self.days_ago(self.rng.randint(2, 25)))
        won_recent = max(3, scale.won // 16)
        lost_recent = max(3, scale.lost // 10)
        specs += [("won", d) for d in self.closed_dates(scale.won, won_recent, max(3, scale.won // 16))]
        specs += [("lost", d) for d in self.closed_dates(scale.lost, lost_recent, 1)]

        manual_left = max(3, len(specs) // 40)
        for deal_id, (stage, close_date) in enumerate(specs, start=1):
            org = self.rng.choice(orgs)
            if deal_id <= len(orgs):
                # The first deals go one to each organization, so none has an empty page
                # whatever today's date does to the random choices.
                org = orgs[deal_id - 1]
            name, value = self.deal_name_and_value(org, used_names)
            people = self.contacts_by_org.get(org["id"], [])
            contact = self.rng.choice(people) if people and self.rng.random() < 0.92 else None
            path = self.path_to(stage)

            closed = stage in ("won", "lost")
            end = close_date if closed else self.today
            length = self.rng.randint(20, 150) if closed else self.rng.randint(3, 160)
            created_day = min(end, self.today) - timedelta(days=length)
            if not closed:
                # A late deal was created well before its close date.
                created_day = min(created_day, close_date - timedelta(days=14))
            created = self.at(created_day)
            probability = USUAL_PROBABILITY[stage]
            if not closed and stage != "new" and manual_left and self.rng.random() < 0.2:
                probability = min(95, max(5, probability + self.rng.choice((-15, -10, 10, 15))))
                manual_left -= 1
            if stage == "won" and contact is not None:
                contact["status"] = "customer"

            self.plan.deals.append(
                {
                    "id": deal_id,
                    "name": name,
                    "organization_id": org["id"],
                    "main_contact_id": contact["id"] if contact else None,
                    "stage": stage,
                    "furthest_stage": self.furthest(path),
                    "value_cents": value,
                    "probability": probability,
                    "close_date": close_date,
                    "position": 0.0,
                    "created_at": created,
                    "updated_at": created,
                }
            )
            self.stage_changes(deal_id, path, created, end if closed else None)

        self.number_positions()

    @staticmethod
    def furthest(path: list[str]) -> str:
        reached = None
        for stage in path:
            reached = furthest_stage(reached, stage)
        return reached or "new"

    def stage_changes(self, deal_id: int, path: list[str], created: datetime, closed_on: date | None) -> None:
        """One entry per change of stage, spread between the deal's creation and its
        close date (or today). Moving to Won or Lost happens on the close date."""
        if len(path) < 2:
            return
        start = created.date()
        finish = closed_on or self.today
        span = max(1, (finish - start).days)
        moves = len(path) - 1
        days = sorted(self.rng.sample(range(1, span + 1), min(moves, span))) if span >= moves else [span] * moves
        while len(days) < moves:
            days.append(days[-1])
        if closed_on is not None:
            days[-1] = span
        previous = created
        for i, (from_stage, to_stage) in enumerate(pairwise(path)):
            day = start + timedelta(days=days[i])
            moment = max(self.at(min(day, self.today)), previous + timedelta(minutes=5))
            moment = min(moment, self.now - timedelta(minutes=5))
            previous = moment
            self.plan.activities.append(
                {
                    "kind": "stage_change",
                    "contact_id": None,
                    "deal_id": deal_id,
                    "description": moved_description(from_stage, to_stage),
                    "from_stage": from_stage,
                    "to_stage": to_stage,
                    "occurred_at": moment,
                    "follow_up_date": None,
                    "follow_up_done": False,
                    "created_at": moment,
                    "updated_at": moment,
                }
            )

    def number_positions(self) -> None:
        """Open columns in close-date order, closed columns newest first."""
        by_stage: dict[str, list[dict[str, Any]]] = {}
        for deal in self.plan.deals:
            by_stage.setdefault(deal["stage"], []).append(deal)
        for stage, deals in by_stage.items():
            deals.sort(key=lambda d: d["close_date"], reverse=stage in ("won", "lost"))
            for position, deal in enumerate(deals, start=1):
                deal["position"] = float(position)

    # ---------- Logged activities and follow-ups ----------

    def fill(self, template: str, first: str) -> str:
        return template.format(
            first=first,
            n=self.rng.choice((12, 25, 40, 60, 85, 120, 200)),
            site=self.rng.choice(SITES),
            month=self.rng.choice(MONTH_NAMES),
        )

    def pick_deal(self, day: date, open_only: bool) -> dict[str, Any] | None:
        """A deal that existed on that day, and was still open then. A few tries, so
        building the large data set stays quick."""
        for _ in range(8):
            deal = self.rng.choice(self.plan.deals)
            if open_only and deal["stage"] not in OPEN_STAGES:
                continue
            if deal["created_at"].date() > day:
                continue
            if deal["stage"] in ("won", "lost") and deal["close_date"] < day:
                continue
            return deal
        return None

    def pick_contact(self, day: date) -> dict[str, Any]:
        for _ in range(8):
            contact = self.rng.choice(self.plan.contacts)
            if contact["created_at"].date() <= day:
                return contact
        return contact

    def logged(self, *, day: date, follow_up: date | None = None, done: bool = False) -> dict[str, Any]:
        """A note, call or email, on a contact or a deal that existed on that day."""
        deal = None
        if self.rng.random() < 0.45:
            deal = self.pick_deal(day, open_only=follow_up is not None and not done)
        if deal is not None:
            contact = self.contacts_by_id.get(deal["main_contact_id"])
            first = contact["name"].split()[0] if contact else "them"
            parent = {"contact_id": None, "deal_id": deal["id"]}
        else:
            contact = self.pick_contact(day)
            day = max(day, contact["created_at"].date())
            first = contact["name"].split()[0]
            parent = {"contact_id": contact["id"], "deal_id": None}
        if follow_up is not None:
            kind = self.rng.choice(("note", "call", "email"))
            description = self.fill(self.rng.choice(TASKS), first)
        else:
            kind = self.rng.choices(("note", "call", "email"), weights=(30, 35, 35))[0]
            description = self.fill(self.rng.choice({"note": NOTES, "call": CALLS, "email": EMAILS}[kind]), first)
        moment = self.at(day)
        return {
            "kind": kind,
            **parent,
            "description": description,
            "from_stage": None,
            "to_stage": None,
            "occurred_at": moment,
            "follow_up_date": follow_up,
            "follow_up_done": done,
            "created_at": moment,
            "updated_at": moment,
        }

    def build_activities(self) -> None:
        scale = self.scale
        self.contacts_by_id = {c["id"]: c for c in self.plan.contacts}
        add = self.plan.activities.append
        for _ in range(scale.follow_ups_today):
            add(self.logged(day=self.days_ago(self.rng.randint(1, 6)), follow_up=self.today))
        for _ in range(scale.follow_ups_soon):
            add(
                self.logged(
                    day=self.days_ago(self.rng.randint(0, 6)),
                    follow_up=self.today + timedelta(days=self.rng.randint(1, 7)),
                )
            )
        for _ in range(scale.overdue):
            add(
                self.logged(day=self.days_ago(self.rng.randint(8, 20)), follow_up=self.days_ago(self.rng.randint(1, 7)))
            )
        for _ in range(scale.later):
            add(
                self.logged(
                    day=self.days_ago(self.rng.randint(0, 10)),
                    follow_up=self.today + timedelta(days=self.rng.randint(9, 40)),
                )
            )
        for _ in range(scale.done):
            day = self.days_ago(self.rng.randint(10, 300))
            add(self.logged(day=day, follow_up=day + timedelta(days=self.rng.randint(2, 9)), done=True))
        plain = scale.logged - (
            scale.follow_ups_today + scale.follow_ups_soon + scale.overdue + scale.later + scale.done
        )
        for _ in range(plain):
            # More activity recently, as in a real CRM.
            ago = int(self.rng.triangular(0, 365, 0))
            add(self.logged(day=self.days_ago(ago)))

    def build(self) -> Plan:
        self.build_organizations()
        self.build_contacts()
        self.build_deals()
        self.build_activities()
        for index, activity in enumerate(sorted(self.plan.activities, key=lambda a: a["occurred_at"]), start=1):
            activity["id"] = index
        return self.plan


def empty(conn: Connection) -> None:
    """Deletes every row, in an order the foreign keys allow."""
    for table in (db.activities, db.deals, db.contacts, db.organizations):
        conn.execute(delete(table))


def load(engine: Engine | None = None, scale: Scale = SAMPLE) -> Plan:
    """Empties the database and loads the data, in one transaction (GEN-6)."""
    engine = engine or db.get_engine()
    db.create_tables(engine)
    plan = Builder(scale, clock.now()).build()
    with engine.begin() as conn:
        empty(conn)
        for table, rows in (
            (db.organizations, plan.organizations),
            (db.contacts, plan.contacts),
            (db.deals, plan.deals),
            (db.activities, sorted(plan.activities, key=lambda a: a["id"])),
        ):
            for start in range(0, len(rows), 2000):
                conn.execute(insert(table), rows[start : start + 2000])
    return plan


def load_sample_data(engine: Engine | None = None) -> Plan:
    return load(engine, SAMPLE)


def main() -> None:
    parser = argparse.ArgumentParser(description="Reset the database to the sample data.")
    parser.add_argument("--large", action="store_true", help="load the large data set for the performance tests")
    args = parser.parse_args()
    plan = load(scale=LARGE if args.large else SAMPLE)
    what = "the large data set" if args.large else "the sample data"
    print(
        f"Loaded {what} into {db.database_path()}: {len(plan.organizations):,} organizations, "
        f"{len(plan.contacts):,} contacts, {len(plan.deals):,} deals and {len(plan.activities):,} activities."
    )


if __name__ == "__main__":
    main()
