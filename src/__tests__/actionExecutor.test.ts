
import { describe, it, expect } from 'vitest';
import { actionExecutor } from '../services/ai/actionExecutor';

describe('AI Action Executor', () => {
  it('should handle updateCanvas calls correctly', async () => {
    const result = await actionExecutor.execute('updateCanvas', {
      mode: 'scientific',
      data: {
        commands: [{ type: 'plot', formula: 'x^2' }]
      }
    });

    expect(result.visualBlock).toBeDefined();
    expect(result.visualBlock?.type).toBe('visual');
    expect(result.visualBlock?.content.mode).toBe('scientific');
    expect(result.visualBlock?.content.geometryData.commands[0].formula).toBe('x**2'); // Should clean formula
  });

  it('should handle navigation controlApp calls', async () => {
    // controlApp doesn't return a visual block, just text response usually
    const result = await actionExecutor.execute('controlApp', {
      action: 'navigate',
      target: 'dashboard'
    });

    expect(result.textResponse).toBe('Acknowledged.');
  });

  it('should reject unsafe visual data', async () => {
    const result = await actionExecutor.execute('updateCanvas', {
      mode: 'scientific',
      data: {
        // Missing required fields or malformed data should be handled gracefully
        commands: null 
      }
    });

    // It should still return a result, but default to 'none' or safe state
    expect(result.visualBlock?.content.mode).toBe('none'); 
  });
});
