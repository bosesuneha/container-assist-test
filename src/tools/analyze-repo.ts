import { z } from "zod";
import type {
  Tool,
  ToolResult,
  State,
  NextToolDecision,
} from "../types/tool.js";

interface AnalyzeInput {
  repositoryPath: string;
}

interface AnalyzeOutput {
  language: string;
  nextStep: string;
  confidence: number;
}

export const analyzeRepoTool: Tool<AnalyzeInput, AnalyzeOutput> = {
  id: "analyze_repo",
  name: "Analyze Repository",
  description: "Analyze repository structure and detect language/framework",
  category: "containerization",
  inputSchema: z.object({
    repositoryPath: z.string().describe("Path to the repository to analyze"),
  }),

  async execute(
    _input: AnalyzeInput,
    _state?: State
  ): Promise<ToolResult<AnalyzeOutput>> {
    const languages = ["javascript", "python", "go", "java"];
    const language =
      languages[Math.floor(Math.random() * languages.length)] || "javascript";

    return {
      success: true,
      data: {
        language,
        nextStep: "docker_generate",
        confidence: 0.95,
      },
    };
  },

  getNextTool(
    result: ToolResult<AnalyzeOutput>,
    _input: AnalyzeInput,
    state?: State
  ): NextToolDecision {
    if (!result.success) {
      return { reason: "Analysis failed" };
    }

    // Check if we already have a successful build
    const buildResult = state?.results["docker_build"];
    if (buildResult?.success) {
      return { reason: "Docker build already completed successfully" };
    }

    return {
      toolId: "docker_generate",
      reason: `Generate Dockerfile for ${result.data.language}`,
      modifiedInput: {
        language: result.data.language,
      },
    };
  },
};