import os
from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.controllers.clientes import router as clientes_router
from app.controllers.vendedores import router as vendedores_router
from app.models.clientes import ClienteModel
from app.models.vendedores import VendedorModel

EXAMPLE_URL = "postgres://user:pass@localhost:5432/mvc"


def create_app(database_url: str | None = None) -> FastAPI:
    url = (
        database_url if database_url is not None else os.environ.get("DATABASE_URL", "")
    )
    clientes = ClienteModel(url)
    vendedores = VendedorModel(url)

    @asynccontextmanager
    async def lifespan(application: FastAPI):
        if not url:
            raise RuntimeError(f"DATABASE_URL is required, for example {EXAMPLE_URL}")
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
