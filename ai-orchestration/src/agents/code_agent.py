import os
import asyncio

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


async def main():
    response = await agent.ainvoke({
        "messages": [
            {
                "role": "user",
                "content": "create a simple snake game in the project using react and css, i cannot acces the arrows from the keyboard fix it"
            }
        ]
    })

    print(response["messages"][-1].text)


if __name__ == "__main__":
    asyncio.run(main())