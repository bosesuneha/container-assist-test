import { z } from "zod";
import type {
  Tool,
  ToolResult,
  State,
  NextToolDecision,
} from "../types/tool.js";

interface BuildInput {
  dockerfilePath: string;
  tag: string;
}

interface BuildOutput {
  imageId: string;
  status: "success" | "failed";
  logs: string[];
}

export const dockerBuildTool: Tool<BuildInput, BuildOutput> = {
  id: "docker_build",
  name: "Docker Build",
  description: "Build Docker image from Dockerfile",
  category: "containerization",
  inputSchema: z.object({
    dockerfilePath: z.string().describe("Path to the Dockerfile"),
    tag: z.string().describe("Docker image tag"),
  }),

  async execute(
    _input: BuildInput,
    state?: State
  ): Promise<ToolResult<BuildOutput>> {
    // Increase success rate if we've tried before (simulating improved Dockerfile)
    const failureCount = state?.failures["docker_build"] || 0;
    const successRate = failureCount > 0 ? 0.8 : 0.4; // Better chance after retry
    const success = Math.random() > 1 - successRate;

    if (success) {
      return {
        success: true,
        data: {
          imageId: `sha256:abc${Date.now()}`,
          status: "success",
          logs: ["Build completed successfully"],
        },
      };
    } else {
      return {
        success: false,
        error: "Docker build failed: Missing dependencies",
      };
    }
  },

  getNextTool(
    result: ToolResult<BuildOutput>,
    _input: BuildInput,
    state?: State
  ): NextToolDecision {
    if (result.success) {
      return { reason: "Build successful, workflow complete" };
    }

    const failureCount = state?.failures["docker_build"] || 0;
    if (failureCount >= 3) {
      return { reason: "Too many build failures, giving up" };
    }

    // Check if we have previous repo analysis data
    const repoResult = state?.results["analyze_repo"];
    const detectedLanguage = repoResult?.language || "javascript";

    return {
      toolId: "docker_generate",
      reason: `Build failed (attempt ${
        failureCount + 1
      }), regenerating Dockerfile`,
      modifiedInput: {
        language: detectedLanguage,
        previousError: result.error,
        enhanced: failureCount > 0,
      },
    };
  },
};
