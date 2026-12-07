import httpx
import json

from langchain_core.tools import tool
from pydantic import BaseModel, Field
from typing import Annotated


SANDBOX_ID = "01a24fc1-c896-772b-bbd8-592fc73cde4d"

BASE_URL = "http://127.0.0.1"

HEADERS = {
    "Host": f"{SANDBOX_ID}.agent.localhost"
}


@tool
async def list_files() -> str:
    """List all the files available in the project directory."""

    async with httpx.AsyncClient(headers=HEADERS, trust_env=False) as client:
        response = await client.get(
            f"{BASE_URL}/list-files"
        )

        response.raise_for_status()

        return json.dumps(response.json()["files"])


@tool
async def read_files(
    files: Annotated[
        list[str],
        "List of project-relative file paths to read"
    ]
) -> str:
    """Read the contents of specified project files."""

    async with httpx.AsyncClient(headers=HEADERS, trust_env=False) as client:
        response = await client.get(
            f"{BASE_URL}/read-files",
            params={"files": ",".join(files)}
        )

        response.raise_for_status()

        return json.dumps(response.json())


class FileUpdate(BaseModel):
    file: str = Field(
        description="Project-relative path of the file"
    )
    content: str = Field(
        description="New content for the file"
    )


@tool
async def update_files(
    files: list[FileUpdate]
) -> str:
    """Update existing project files or create new files."""

    async with httpx.AsyncClient(headers=HEADERS, trust_env=False) as client:
        response = await client.patch(
            f"{BASE_URL}/update-files",
            json={
                "updates": [
                    file.model_dump() for file in files
                ]
            }
        )

        response.raise_for_status()

        return json.dumps(response.json()["results"])