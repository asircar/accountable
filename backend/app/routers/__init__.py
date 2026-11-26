"""The API's routers, in the order they're added to the app."""

from backend.app.routers import activities, contacts, dashboard, deals, organizations, pipeline

ROUTERS = [
    organizations.router,
    contacts.router,
    deals.router,
    pipeline.router,
    activities.router,
    dashboard.router,
]
