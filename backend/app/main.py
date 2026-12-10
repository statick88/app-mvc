import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI

from app.controllers.clientes import router as clientes_router
from app.controllers.vendedores import router as vendedores_router
from app.models.clientes import ClienteModel
from app.models.vendedores import VendedorModel


def create_app(database_path: str | Path | None = None) -> FastAPI:
    path = (
        database_path
        if database_path is not None
        else os.environ.get("DATABASE_PATH", "data/clientes.db")
    )
    clientes = ClienteModel(path)
    vendedores = VendedorModel(path)

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        clientes.initialize()
        vendedores.initialize()
        yield

    application = FastAPI(
        title="Clientes y vendedores MVC",
        version="1.0.0",
        lifespan=lifespan,
        docs_url="/api/docs",
        openapi_url="/api/openapi.json",
        redoc_url=None,
    )
    application.state.clientes = clientes
    application.state.vendedores = vendedores
    application.include_router(clientes_router)
    application.include_router(vendedores_router)
    return application


app = create_app()
