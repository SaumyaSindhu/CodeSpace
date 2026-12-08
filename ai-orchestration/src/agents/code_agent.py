import os

from dotenv import load_dotenv
from langchain_google_genai import ChatGoogleGenerativeAI
from langchain.agents import create_agent

from .tools import list_files, read_files, update_files

load_dotenv()

model = ChatGoogleGenerativeAI(
    model="gemini-3.5-flash-lite",
    google_api_key=os.getenv("GOOGLE_API_KEY"),
    timeout=60,
    max_retries=3
)

agent = create_agent(
    model=model,
    tools=[list_files, read_files, update_files]
)


