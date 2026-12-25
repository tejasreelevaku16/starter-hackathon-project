"""API endpoints for fictional Nexus Finance Technologies resources."""

from typing import Annotated

from fastapi import APIRouter, HTTPException, Query

from app.schemas import CompanyResourceRead
from app.services.environment import get_company_resource, list_company_resources

router = APIRouter(prefix="/resources", tags=["resources"])


@router.get("", response_model=list[CompanyResourceRead])
def read_resources(
    resource_type: Annotated[str | None, Query(max_length=80)] = None,
    department: Annotated[str | None, Query(max_length=80)] = None,
    active: Annotated[bool | None, Query()] = None,
) -> list[dict]:
    return list_company_resources(
        resource_type=resource_type,
        department=department,
        active=active,
    )


@router.get("/{resource_id}", response_model=CompanyResourceRead)
def read_resource(resource_id: str) -> dict:
    resource = get_company_resource(resource_id)
    if resource is None:
        raise HTTPException(status_code=404, detail="Resource not found.")
    return resource
