import { useMemo } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import rehypeRaw from "rehype-raw";
import rehypeSanitize from "rehype-sanitize";
import { sharedMarkdownComponents } from "@/utils/sharedMarkdownComponents";
import { irisSanitizeSchema } from "@/utils/markdownSanitizeSchema";
import { irisSpacing, irisTypography } from "@/utils/irisMarkdown";

export const createIrisMarkdownComponents = (isStreaming = false) => {
  const shared = sharedMarkdownComponents(isStreaming);

  return {
    ...shared,
    p: ({ children, node, ...props }: any) => {
      // Raw block-level HTML in model output would otherwise be wrapped in a
      // <p>, which is invalid. Render a <div> when a child is a block element.
      const hasBlockChild = node?.children?.some(
        (child: any) =>
          child.type === "element" &&
          (child.tagName === "aside" ||
            child.tagName === "div" ||
            child.tagName === "section" ||
            child.tagName === "blockquote"),
      );

      if (hasBlockChild) {
        return (
          <div className={`${irisTypography.body} ${irisSpacing.paragraph} iris-md-paragraph`} {...props}>
            {children}
          </div>
        );
      }

      return (
        <p className={`${irisTypography.body} ${irisSpacing.paragraph} iris-md-paragraph`} {...props}>
          {children}
        </p>
      );
    },
    h1: ({ children, ...props }: any) => (
      <h1 className={`${irisTypography.heading} ${irisSpacing.heading} iris-md-heading iris-md-h1`} {...props}>{children}</h1>
    ),
    h2: ({ children, ...props }: any) => (
      <h2 className={`${irisTypography.heading} ${irisSpacing.heading} iris-md-heading`} {...props}>{children}</h2>
    ),
    h3: ({ children, ...props }: any) => (
      <h3 className={`${irisTypography.subheading} ${irisSpacing.heading} iris-md-heading`} {...props}>{children}</h3>
    ),
    h4: ({ children, ...props }: any) => (
      <h4 className={`${irisTypography.subheading} ${irisSpacing.heading} iris-md-heading`} {...props}>{children}</h4>
    ),
    ul: ({ children, ...props }: any) => <ul className={`iris-md-list ${irisSpacing.list}`} {...props}>{children}</ul>,
    ol: ({ children, ...props }: any) => <ol className={`iris-md-list ${irisSpacing.list}`} {...props}>{children}</ol>,
    li: ({ children, ...props }: any) => <li className="iris-md-list-item" {...props}>{children}</li>,
    blockquote: ({ children, ...props }: any) => (
      <blockquote className="iris-md-blockquote" {...props}>{children}</blockquote>
    ),
    table: ({ children, ...props }: any) => (
      <div className="iris-md-table-wrapper">
        <table className="iris-md-table" {...props}>{children}</table>
      </div>
    ),
  };
};

interface IrisMarkdownRendererProps {
  content: string;
  isStreaming?: boolean;
}

export const IrisMarkdownRenderer = ({ content, isStreaming = false }: IrisMarkdownRendererProps) => {
  const components = useMemo(() => createIrisMarkdownComponents(isStreaming), [isStreaming]);

  return (
    <ReactMarkdown
      remarkPlugins={[remarkGfm, remarkMath]}
      rehypePlugins={[rehypeRaw, [rehypeSanitize, irisSanitizeSchema], rehypeKatex]}
      components={components}
    >
      {content}
    </ReactMarkdown>
  );
};

export default IrisMarkdownRenderer;
