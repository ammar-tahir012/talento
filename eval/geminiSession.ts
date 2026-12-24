// Stands in for the recruiter's AI account in the evaluation: the chat format of AI Connect, answered by Gemini.

import { GoogleGenAI } from '@google/genai';
import type { Content, Part } from '@google/genai';
import { textOf } from '@tensorpass/aiconnect';
import type { ChatMessage, ContentPart, ProviderSession } from '@tensorpass/aiconnect';

// Gemini 3 asks for the signature of each function call back with the call, which the shared chat format does not carry.
type Signatures = Map<string, string | undefined>;

function contentOf(message: ChatMessage, signatures: Signatures): Content {
  switch (message.role) {
    case 'assistant':
      return {
        role: 'model',
        parts: [
          ...(message.content ? [{ text: message.content }] : []),
          ...(message.toolCalls ?? []).map(({ id, name, arguments: args }): Part => ({
            functionCall: { name, args }, thoughtSignature: signatures.get(id),
          })),
        ],
      };
    case 'tool':
      return {
        role: 'user',
        parts: [{ functionResponse: { name: message.name, response: { result: textOf(message.content as string) } } }],
      };
    default:
      return { role: 'user', parts: [{ text: textOf(message.content as string | ContentPart[]) }] };
  }
}

// The free tier of Gemini answers 15 requests a minute, so a refused request waits and is sent again.
const ATTEMPTS = 8;
const WAIT_MS = 8_000;

export function geminiSession(keys: string[], model = process.env.EVAL_MODEL || 'gemini-3.5-flash-lite'): ProviderSession {
  const signatures: Signatures = new Map();
  let next = Math.floor(Math.random() * keys.length);
  return {
    providerId: 'gemini',
    model,
    async chat({ messages, tools, signal }) {
      let failure: unknown;
      for (let attempt = 0; attempt < ATTEMPTS; attempt += 1) {
        next = (next + 1) % keys.length;
        try {
          const answer = await new GoogleGenAI({ apiKey: keys[next] }).models.generateContent({
            model,
            contents: messages.filter(({ role }) => role !== 'system').map((message) => contentOf(message, signatures)),
            config: {
              abortSignal: signal,
              temperature: 0,
              systemInstruction: messages.filter(({ role }) => role === 'system').map(({ content }) => content).join('\n'),
              ...(tools?.length ? {
                tools: [{
                  functionDeclarations: tools.map(({ name, description, inputSchema }) => ({
                    name, description, parametersJsonSchema: inputSchema,
                  })),
                }],
              } : {}),
            },
          });
          const parts = answer.candidates?.[0]?.content?.parts ?? [];
          const toolCalls = parts.flatMap(({ functionCall, thoughtSignature }, index) => {
            if (!functionCall) {
              return [];
            }
            const id = `${messages.length}-${index}`;
            signatures.set(id, thoughtSignature);
            return [{ id, name: functionCall.name!, arguments: functionCall.args ?? {} }];
          });
          const text = parts.map((part) => (part.thought ? '' : part.text ?? '')).join('');
          return {
            message: { role: 'assistant', content: text, ...(toolCalls.length ? { toolCalls } : {}) },
            finishReason: toolCalls.length ? 'toolCalls' : 'stop',
            model,
          };
        } catch (error) {
          failure = error;
          signal?.throwIfAborted();
          if (/"code":(429|503)/.test(String(error))) {
            await new Promise((resolve) => setTimeout(resolve, WAIT_MS));
          }
        }
      }
      throw failure;
    },
  };
}
