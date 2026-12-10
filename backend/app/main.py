import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from app.controllers.clientes import router
from app.models.clientes import ClienteModel


def create_app(database_path: str | Path | None = None) -> FastAPI:
    model = ClienteModel(
        database_path if database_path is not None
        else os.environ.get("DATABASE_PATH", "data/clientes.db")
    )

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        model.initialize()
        yield

    application = FastAPI(
        title="Clientes MVC", version="1.0.0", lifespan=lifespan,
        docs_url="/api/docs", openapi_url="/api/openapi.json", redoc_url=None,
    )
    application.state.clientes = model
    application.include_router(router)
    return application


app = create_app()
