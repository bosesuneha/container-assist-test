import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import type {
  Tool,
  State,
  ToolResult,
} from "./src/types/tool.js";

import { analyzeRepoTool } from "./src/tools/analyze-repo.js";
import { dockerGenerateTool } from "./src/tools/docker-generate.js";
import { dockerBuildTool } from "./src/tools/docker-build.js";

class ToolRegistrar {
  private tools = new Map<string, Tool>();
  private state: State = { failures: {}, results: {} };

  constructor(private server: McpServer) {}

  register(tool: Tool): void {
    this.tools.set(tool.id, tool);

    this.server.registerTool(
      tool.id,
      {
        title: tool.name,
        description: tool.description,
        inputSchema: tool.inputSchema,
      },
      async (input: any) => {
        try {
          const result: ToolResult = await tool.execute(input, this.state);

          // Update state
          if (result.success) {
            this.state.results[tool.id] = result.data;
          } else {
            this.state.failures[tool.id] =
              (this.state.failures[tool.id] || 0) + 1;
          }

          // Get next tool suggestion
          let nextToolInfo = "";
          if (tool.getNextTool) {
            const nextDecision = tool.getNextTool(result, input, this.state);
            if (nextDecision.toolId) {
              nextToolInfo = `\n\nSuggested next step: ${
                nextDecision.toolId
              }${nextDecision.reason ? ` (${nextDecision.reason})` : ""}`;
            } else if (nextDecision.reason) {
              nextToolInfo = `\n\nWorkflow status: ${nextDecision.reason}`;
            }
          }

          const responseText = result.success
            ? `✅ **${tool.name} completed**\n${JSON.stringify(
                result.data,
                null,
                2
              )}` + nextToolInfo
            : `❌ **${tool.name} failed**: ${result.error}` + nextToolInfo;

          return {
            content: [
              {
                type: "text" as const,
                text: responseText,
              },
            ],
          };
        } catch (error) {
          this.state.failures[tool.id] =
            (this.state.failures[tool.id] || 0) + 1;

          return {
            content: [
              {
                type: "text" as const,
                text: `❌ **${tool.name} crashed**: ${
                  error instanceof Error ? error.message : "Unknown error"
                }`,
              },
            ],
          };
        }
      }
    );
  }

  registerAll(tools: Tool[]): void {
    tools.forEach((tool) => this.register(tool));
  }
}

// Initialize server
const server = new McpServer({
  name: "Container Assist Server",
  version: "3.0.0",
});

const registrar = new ToolRegistrar(server);

// Register all tools
const allTools: Tool[] = [
  analyzeRepoTool,
  dockerGenerateTool,
  dockerBuildTool,
];

try {
  // Register tools before connecting
  registrar.registerAll(allTools);
  console.error(
    `✅ Registered ${allTools.length} tools:`,
    allTools.map((t) => t.id).join(", ")
  );

  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("MCP server connected and ready");
} catch (error) {
  console.error("Failed to start MCP server:", error);
  process.exit(1);
}
