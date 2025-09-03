export interface State {
  failures: Record<string, number>;
  results: Record<string, any>;
}

export type ToolResult<TOutput = any> = 
  | { success: true; data: TOutput }
  | { success: false; error: string };

export interface NextToolDecision {
  toolId?: string; 
  reason?: string; 
  modifiedInput?: any;
}

export interface Tool<TInput = any, TOutput = any> {
  id: string;
  name: string;
  description: string;
  category: string;
  inputSchema: any;
  execute(input: TInput, state?: State): Promise<ToolResult<TOutput>>;
  getNextTool?(result: ToolResult<TOutput>, input: TInput, state?: State): NextToolDecision;
}