import asyncio
import sys
from pathlib import Path
from mcp import ClientSession, StdioServerParameters
from mcp.client.stdio import stdio_client

async def main():
    server_file = Path(__file__).with_name("server.py")

    params = StdioServerParameters(
        command=sys.executable,
        args=[str(server_file)]
    )

    async with stdio_client(params) as (read, write):
        async with ClientSession(read, write) as session:
            await session.initialize()
            result = await session.list_tools()

            print("\nTOOLS RECEIVED THROUGH MCP:")
            for tool in result.tools:
                print("-", tool.name)

            print("\nTOTAL RECEIVED:", len(result.tools))

asyncio.run(main())
