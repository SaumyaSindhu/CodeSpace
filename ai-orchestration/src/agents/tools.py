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

    writer = runtime.stream_writer

    project_id = runtime.context.projectId
    base_url = f"http://sandbox-service-{project_id}:3000"

    writer("Listing files in project directory...\n")

    async with httpx.AsyncClient(
        trust_env=False, timeout=60.0
    ) as client:
        response = await client.get(f"{base_url}/list-files")
        response.raise_for_status()

        files = response.json()["files"]

        writer(f"Files listed successfully. Files: {', '.join(files)}\n")

        return json.dumps(files)

@tool
async def read_files(
    files: Annotated[list[str], "List of project-relative file paths to read"],
    runtime: ToolRuntime[AgentContext]
) -> str:
    """Read the contents of specified project files."""

    writer = runtime.stream_writer

    project_id = runtime.context.projectId
    base_url = f"http://sandbox-service-{project_id}:3000"

    writer(f"Reading files: {', '.join(files)}...\n")

    async with httpx.AsyncClient(
        trust_env=False, timeout=60.0
    ) as client:
        response = await client.get(
            f"{base_url}/read-files",
            params={"files": ",".join(files)}
        )
        response.raise_for_status()

        writer(f"File read request completed. Files: {', '.join(files)}\n")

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

    writer = runtime.stream_writer

    project_id = runtime.context.projectId
    base_url = f"http://sandbox-service-{project_id}:3000"

    file_names = ", ".join(file.file for file in files)

    writer(f"Updating files: {file_names}...\n")

    async with httpx.AsyncClient(
        trust_env=False, timeout=60.0
    ) as client:
        response = await client.patch(
            f"{base_url}/update-files",
            json={
                "updates": [file.model_dump() for file in files]
            }
        )
        response.raise_for_status()

        writer(f"File update request completed. Files: {file_names}\n")

        return json.dumps(response.json()["results"])