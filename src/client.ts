#!/usr/bin/env node
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import * as fs from 'fs';
import * as path from 'path';
import * as pty from 'node-pty';

const mcpServer = new McpServer({
    name: 'nestjs-repl-mcp',
    version: '0.1.0'
});

const replProcesses: Map<string, pty.IPty> = new Map();

mcpServer.registerTool(
    'list_projects',
    {
        description: 'List all NestJS projects in the workspace',
        inputSchema: {
            rootPath: z.string().optional().describe('Root path to search for projects (optional, defaults to parent of current working directory)')
        }
    },
    async ({ rootPath }) => {
        const searchPath = rootPath || path.resolve(process.cwd(), '..');
        const projects = [];
        try {
             const entries = fs.readdirSync(searchPath, { withFileTypes: true });
             for (const entry of entries) {
                 if (entry.isDirectory()) {
                     const fullPath = path.join(searchPath, entry.name);
                     if (fs.existsSync(path.join(fullPath, 'nest-cli.json'))) {
                         projects.push({
                             name: entry.name,
                             path: fullPath
                         });
                     }
                 }
             }
        } catch (e) {
            return { content: [{ type: 'text', text: `Error scanning directory: ${e}` }] };
        }
        
        return {
            content: [{ type: 'text', text: JSON.stringify(projects, null, 2) }]
        };
    }
);

mcpServer.registerTool(
    'repl_command',
    {
        description: 'Run a command in a NestJS REPL',
        inputSchema: {
            projectPath: z.string(),
            command: z.string()
        }
    },
    async ({ projectPath, command }) => {
        let proc = replProcesses.get(projectPath);
        
        if (!proc) {
            proc = pty.spawn('npm', ['run', 'start:repl'], {
                cwd: projectPath,
                env: { ...process.env, FORCE_COLOR: '0' },
                cols: 200,
                rows: 30
            });
            
            replProcesses.set(projectPath, proc);
            
            proc.onExit(() => {
                replProcesses.delete(projectPath);
            });
            
            // Wait for REPL to start up and consume startup output
            await new Promise(resolve => {
                let startupComplete = false;
                let startupListener: any;
                
                const startupHandler = (data: string) => {
                    if (data.includes('REPL initialized') || data.includes('>')) {
                        startupComplete = true;
                    }
                };
                
                startupListener = proc!.onData(startupHandler);
                
                setTimeout(() => {
                    startupListener.dispose();
                    resolve(undefined);
                }, 7000);
            });
        }
        
        return new Promise((resolve) => {
            const allData: string[] = [];
            
            const onData = (data: string) => {
                allData.push(data);
            };
            
            const listener = proc!.onData(onData);
            
            // Send the command
            proc!.write(command + '\r');
            
            // Wait for output
            setTimeout(() => {
                listener.dispose();
                
                const rawOutput = allData.join('');
                
                // Clean up the output
                let cleaned = rawOutput
                    .replace(/\x1b\[[0-9;]*[a-zA-Z]/g, '') // Remove all ANSI escape codes
                    .replace(/\r/g, '') // Remove carriage returns
                    .split('\n')
                    .filter(line => {
                        const trimmed = line.trim();
                        return trimmed.length > 0 && 
                               trimmed !== '>' && 
                               !trimmed.startsWith('(To exit') &&
                               trimmed !== command;
                    })
                    .join('\n')
                    .trim();
                
                const result = cleaned.length > 0 ? cleaned : 
                              rawOutput.length > 0 ? `Raw output:\n${rawOutput}` :
                              `No output captured. Chunks: ${allData.length}, Total length: ${rawOutput.length}`;
                
                resolve({
                    content: [{ 
                        type: 'text', 
                        text: result
                    }]
                });
            }, 3000);
        });
    }
);

async function main() {
    const transport = new StdioServerTransport();
    await mcpServer.connect(transport);
    console.log('MCP server is running...');
}

main().catch(error => {
    console.error('Server error:', error);
    process.exit(1);
});