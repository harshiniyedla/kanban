import DOMPurify from 'dompurify'

export default function RichTextContent({ content, className = '' }) {
  const sanitizedContent = DOMPurify.sanitize(content || '', {
    USE_PROFILES: { html: true },
  })

  return (
    <div
      className={className}
      dangerouslySetInnerHTML={{ __html: sanitizedContent }}
    />
  )
}
