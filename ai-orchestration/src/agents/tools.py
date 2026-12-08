import httpx
import json

from dataclasses import dataclass
from langchain.tools import tool, ToolRuntime
from pydantic import BaseModel, Field
from typing import Annotated


@dataclass
class AgentContext:
    projectId: str


@tool
async def list_files(runtime: ToolRuntime[AgentContext]) -> str:
    """List all the files available in the project directory."""

    project_id = runtime.context.projectId
    base_url = f"http://sandbox-service-{project_id}:3000"

    print("Using list files tool")

    async with httpx.AsyncClient(trust_env=False) as client:
        response = await client.get(f"{base_url}/list-files")
        response.raise_for_status()

        return json.dumps(response.json()["files"])


@tool
async def read_files(
    files: Annotated[list[str], "List of project-relative file paths to read"],
    runtime: ToolRuntime[AgentContext]
) -> str:
    """Read the contents of specified project files."""

    project_id = runtime.context.projectId
    base_url = f"http://sandbox-service-{project_id}:3000"

    print("Using read files tool:", files)

    async with httpx.AsyncClient(trust_env=False) as client:
        response = await client.get(
            f"{base_url}/read-files",
            params={"files": ",".join(files)}
        )
        response.raise_for_status()

        return json.dumps(response.json())


class FileUpdate(BaseModel):
    file: str = Field(description="Project-relative path of the file")
    content: str = Field(description="New content for the file")


@tool
async def update_files(
    files: list[FileUpdate],
    runtime: ToolRuntime[AgentContext]
) -> str:
    """Update existing project files or create new files."""

    project_id = runtime.context.projectId
    base_url = f"http://sandbox-service-{project_id}:3000"

    print("Using update files tool")

    async with httpx.AsyncClient(trust_env=False) as client:
        response = await client.patch(
            f"{base_url}/update-files",
            json={
                "updates": [file.model_dump() for file in files]
            }
        )
        response.raise_for_status()

        return json.dumps(response.json()["results"])