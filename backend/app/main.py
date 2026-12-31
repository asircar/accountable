"""The FastAPI app. Everything is under /api, which Vite passes on from the frontend."""

from __future__ import annotations

from contextlib import asynccontextmanager

from fastapi import APIRouter, FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse

from backend.app import db
from backend.app.rules import NotFound, RuleError


@asynccontextmanager
async def lifespan(_app: FastAPI):
    db.init_database()
    yield


def _field_message(error: dict) -> str:
    kind = error.get("type", "")
    if kind == "missing":
        return "This is required."
    if kind.startswith(("int", "float")):
        return "Enter a number."
    if kind.startswith("date"):
        return "Enter a date."
    if kind in ("literal_error", "enum"):
        return "Choose one of the options."
    if kind.startswith("string"):
        return "Enter some text."
    return "This doesn't look right."


def _add_error_replies(app: FastAPI) -> None:
    @app.exception_handler(RequestValidationError)
    async def validation_error(_request: Request, exc: RequestValidationError) -> JSONResponse:
        errors: dict[str, str] = {}
        for error in exc.errors():
            location = [str(part) for part in error.get("loc", ()) if part not in ("body", "query", "path")]
            field = location[-1] if location else "request"
            errors.setdefault(field, _field_message(error))
        return JSONResponse({"errors": errors}, status_code=422)

    @app.exception_handler(RuleError)
    async def rule_error(_request: Request, exc: RuleError) -> JSONResponse:
        return JSONResponse({"errors": exc.errors}, status_code=422)

    @app.exception_handler(NotFound)
    async def not_found(_request: Request, exc: NotFound) -> JSONResponse:
        return JSONResponse({"detail": f"That {exc.what} doesn't exist."}, status_code=404)


def create_app() -> FastAPI:
    app = FastAPI(title="Accountable", lifespan=lifespan)
    _add_error_replies(app)

    api = APIRouter(prefix="/api")

    @api.get("/health")
    def health() -> dict[str, str]:
        return {"status": "ok"}

    from backend.app.routers import ROUTERS

    for router in ROUTERS:
        api.include_router(router)
    app.include_router(api)
    return app


app = create_app()
