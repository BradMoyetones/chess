// Elementos de Markdown con los detalles de fumadocs: el título es un enlace a sí mismo con el icono de enlace al
// pasar el ratón, los enlaces externos abren aparte y las tablas se desplazan en pantallas angostas.
import type { ComponentProps } from "react";
import { Link as LinkIcon } from "lucide-react";
import type { MDXComponents } from "mdx/types";

function heading(Tag: "h2" | "h3" | "h4" | "h5" | "h6") {
  return function Heading({ id, children, ...props }: ComponentProps<"h2">) {
    if (!id) return <Tag {...props}>{children}</Tag>;
    return (
      <Tag id={id} {...props}>
        <a href={`#${id}`} className="doc-anchor">
          {children}
          <LinkIcon aria-hidden className="doc-anchor-icon" />
        </a>
      </Tag>
    );
  };
}

export const mdxComponents: MDXComponents = {
  h2: heading("h2"),
  h3: heading("h3"),
  h4: heading("h4"),
  h5: heading("h5"),
  h6: heading("h6"),
  a: ({ href = "", ...props }) =>
    /^https?:/.test(href) ? <a href={href} target="_blank" rel="noopener noreferrer" {...props} /> : <a href={href} {...props} />,
  table: (props) => (
    <div className="doc-table">
      <table {...props} />
    </div>
  ),
};
