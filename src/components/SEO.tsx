import { useEffect } from "react";
import { getSiteUrl } from "@/lib/catalog";

interface SEOProps {
  title: string;
  description: string;
  canonicalPath?: string;
  ogType?: "website" | "product";
  structuredData?: Record<string, unknown> | Record<string, unknown>[];
}

function upsertMeta(selector: string, attrs: Record<string, string>) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement("meta");
    document.head.appendChild(el);
  }
  for (const [key, value] of Object.entries(attrs)) {
    el.setAttribute(key, value);
  }
}

function upsertCanonical(href: string) {
  let link = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.setAttribute("rel", "canonical");
    document.head.appendChild(link);
  }
  link.setAttribute("href", href);
}

const SEO = ({
  title,
  description,
  canonicalPath = "/",
  ogType = "website",
  structuredData,
}: SEOProps) => {
  const serializedJsonLd = structuredData ? JSON.stringify(structuredData) : null;

  useEffect(() => {
    const baseUrl = getSiteUrl();
    const canonicalUrl = baseUrl ? `${baseUrl}${canonicalPath}` : "";
    document.title = title;

    upsertMeta('meta[name="description"]', { name: "description", content: description });
    upsertMeta('meta[property="og:title"]', { property: "og:title", content: title });
    upsertMeta('meta[property="og:description"]', {
      property: "og:description",
      content: description,
    });
    upsertMeta('meta[property="og:type"]', { property: "og:type", content: ogType });
    if (canonicalUrl) {
      upsertMeta('meta[property="og:url"]', { property: "og:url", content: canonicalUrl });
      upsertCanonical(canonicalUrl);
    }
    upsertMeta('meta[name="twitter:title"]', { name: "twitter:title", content: title });
    upsertMeta('meta[name="twitter:description"]', {
      name: "twitter:description",
      content: description,
    });

    // The build writes a page's own structured data into the HTML, so a crawler
    // reads it before any JavaScript runs. Once this component has the same
    // data, the static copy is removed rather than stacked: two Product nodes
    // for one product is a contradiction, not redundancy.
    const existingScript = document.head.querySelector<HTMLScriptElement>(
      'script[data-mm-jsonld="true"]',
    );
    if (existingScript) {
      existingScript.remove();
    }
    if (serializedJsonLd) {
      document.head
        .querySelectorAll<HTMLScriptElement>('script[type="application/ld+json"]')
        .forEach((node) => {
          if (node.getAttribute("data-mm-jsonld") !== "true") node.remove();
        });
    }

    if (serializedJsonLd) {
      const script = document.createElement("script");
      script.type = "application/ld+json";
      script.setAttribute("data-mm-jsonld", "true");
      script.textContent = serializedJsonLd;
      document.head.appendChild(script);
    }

    return () => {
      const script = document.head.querySelector<HTMLScriptElement>(
        'script[data-mm-jsonld="true"]',
      );
      if (script) script.remove();
    };
  }, [title, description, canonicalPath, ogType, serializedJsonLd]);

  return null;
};

export default SEO;
