import { z } from "zod";
import type {
  Tool,
  ToolResult,
  State,
  NextToolDecision,
} from "../types/tool.js";

interface GenerateInput {
  language: string;
  previousError?: string;
  enhanced?: boolean;
}

interface GenerateOutput {
  dockerfileContent: string;
  strategy: string;
}

export const dockerGenerateTool: Tool<GenerateInput, GenerateOutput> = {
  id: "docker_generate",
  name: "Docker Generate",
  description: "Generate Dockerfile based on language and previous errors",
  category: "containerization",
  inputSchema: z.object({
    language: z.string().describe("Programming language detected"),
    previousError: z
      .string()
      .optional()
      .describe("Previous error message if any"),
    enhanced: z
      .boolean()
      .optional()
      .describe("Whether to use enhanced Dockerfile"),
  }),

  async execute(
    input: GenerateInput,
    _state?: State
  ): Promise<ToolResult<GenerateOutput>> {
    const strategy = input.enhanced ? "enhanced" : "basic";
    const baseImages = {
      javascript: "node:18",
      python: "python:3.11",
      go: "golang:1.21",
      java: "openjdk:17",
    };

    const baseImage =
      baseImages[input.language as keyof typeof baseImages] || "ubuntu:22.04";

    let dockerfile = `FROM ${baseImage}\nWORKDIR /app\nCOPY . .`;

    if (input.language === "javascript") {
      dockerfile += `\nRUN npm install${
        input.enhanced ? " --include=dev" : ""
      }\nEXPOSE 3000\nCMD ["npm", "start"]`;
    } else if (input.language === "python") {
      dockerfile += `\nRUN pip install -r requirements.txt\nEXPOSE 8000\nCMD ["python", "app.py"]`;
    } else {
      dockerfile += `\nEXPOSE 8080\nCMD ["./app"]`;
    }

    return {
      success: true,
      data: {
        dockerfileContent: dockerfile,
        strategy,
      },
    };
  },

  getNextTool(
    result: ToolResult<GenerateOutput>,
    input: GenerateInput,
    _state?: State
  ): NextToolDecision {
    if (!result.success) {
      return { reason: "Dockerfile generation failed" };
    }

    return {
      toolId: "docker_build",
      reason: "Dockerfile generated, proceeding to build",
      modifiedInput: {
        dockerfilePath: "./Dockerfile",
        tag: `app:${input.language}-${result.data.strategy}`,
      },
    };
  },
};
