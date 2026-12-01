import * as fs from 'node:fs';
import * as handlebars from 'handlebars';

jest.mock('node:fs');
jest.mock('handlebars', () => ({
  compile: jest.fn(),
}));

const mockFs = fs as jest.Mocked<typeof fs>;
const mockHandlebars = handlebars as jest.Mocked<typeof handlebars>;

describe('TemplateLoaderUtil', () => {
  let TemplateLoaderUtil: any;

  beforeAll(() => {
    mockHandlebars.compile.mockImplementation((source: string) => {
      return (context: Record<string, unknown>) => {
        let result = source;
        Object.keys(context).forEach(key => {
          const regex = new RegExp(`\\{\\{${key}\\}\\}`, 'g');
          result = result.replace(regex, String(context[key]));
        });
        result = result.replace(/\{\{#if (\w+)\}\}(.*?)\{\{else\}\}(.*?)\{\{\/if\}\}/gs, (match, cond, ifTrue, ifFalse) => {
          return context[cond] ? ifTrue : ifFalse;
        });
        result = result.replace(/\{\{#each (\w+)\}\}(.*?)\{\{\/each\}\}/gs, (match, arrKey, itemTemplate) => {
          const arr = context[arrKey] as any[];
          if (!Array.isArray(arr)) return '';
          return arr.map(item => {
            let itemResult = itemTemplate;
            if (typeof item === 'object') {
              Object.keys(item).forEach(k => {
                itemResult = itemResult.replace(new RegExp(`\\{\\{${k}\\}\\}`, 'g'), String(item[k]));
              });
            } else {
              itemResult = itemResult.replace(/\{\{this\}\}/g, String(item));
            }
            return itemResult;
          }).join('');
        });
        return result;
      };
    });

    const module = require('../../src/core/utils/template-loader.util');
    TemplateLoaderUtil = module.TemplateLoaderUtil;
  });

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('render', () => {
    it('should resolve template from first candidate path', () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue('Hello {{name}}!');

      const result = TemplateLoaderUtil.render('test/template1.txt', { name: 'World' });

      expect(result).toBe('Hello World!');
      expect(mockFs.existsSync).toHaveBeenCalled();
      expect(mockFs.readFileSync).toHaveBeenCalled();
    });

    it('should try multiple candidate paths', () => {
      mockFs.existsSync
        .mockReturnValueOnce(false)
        .mockReturnValueOnce(false)
        .mockReturnValueOnce(false)
        .mockReturnValueOnce(true);
      mockFs.readFileSync.mockReturnValue('Hello {{name}}!');

      const result = TemplateLoaderUtil.render('test/template2.txt', { name: 'World' });

      expect(result).toBe('Hello World!');
      expect(mockFs.existsSync).toHaveBeenCalledTimes(4);
    });

    it('should throw when template not found in any location', () => {
      mockFs.existsSync.mockReturnValue(false);

      expect(() => TemplateLoaderUtil.render('missing/template.txt', {})).toThrow(
        'Template not found for "missing/template.txt"',
      );
    });

    it('should cache compiled templates', () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue('Hello {{name}}!');

      TemplateLoaderUtil.render('test/template3.txt', { name: 'World' });
      TemplateLoaderUtil.render('test/template3.txt', { name: 'Another' });

      expect(mockFs.readFileSync).toHaveBeenCalledTimes(1);
    });

    it('should handle handlebars expressions', () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue('{{#if condition}}Yes{{else}}No{{/if}}');

      expect(TemplateLoaderUtil.render('test/template4.txt', { condition: true })).toBe('Yes');
      expect(TemplateLoaderUtil.render('test/template4.txt', { condition: false })).toBe('No');
    });

    it('should handle loops in templates', () => {
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue('{{#each items}}{{this}},{{/each}}');

      const result = TemplateLoaderUtil.render('test/template5.txt', {
        items: ['a', 'b', 'c'],
      });
      expect(result).toBe('a,b,c,');
    });
  });
});