import { EditorContent, useEditor } from '@tiptap/react'
import StarterKit from '@tiptap/starter-kit'
import Link from '@tiptap/extension-link'
import Underline from '@tiptap/extension-underline'
import {
  Bold,
  Italic,
  Link2,
  List,
  ListOrdered,
  Underline as UnderlineIcon,
  Unlink,
} from 'lucide-react'
import { useState } from 'react'

function normalizeLink(value) {
  const input = value.trim()
  if (!input) return null

  const candidate = /^[a-z][a-z\d+.-]*:/i.test(input)
    ? input
    : `https://${input}`

  try {
    const url = new URL(candidate)
    return ['http:', 'https:', 'mailto:'].includes(url.protocol)
      ? url.toString()
      : null
  } catch {
    return null
  }
}

export default function RichTextEditor({ value, onChange }) {
  const [isAddingLink, setIsAddingLink] = useState(false)
  const [linkValue, setLinkValue] = useState('')
  const [linkError, setLinkError] = useState('')
  const editor = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({ link: false, underline: false }),
      Underline,
      Link.configure({
        autolink: true,
        linkOnPaste: true,
        openOnClick: false,
        HTMLAttributes: { rel: 'noopener noreferrer', target: '_blank' },
      }),
    ],
    content: value || '',
    editorProps: {
      attributes: {
        'aria-label': 'Task description rich text',
        class: 'rich-text-editable',
      },
    },
    onUpdate: ({ editor: currentEditor }) => {
      onChange(currentEditor.isEmpty ? '' : currentEditor.getHTML())
    },
  })

  if (!editor) return null

  function applyLink(event) {
    event.preventDefault()
    if (editor.state.selection.empty) {
      setLinkError('Select text in the description before adding a link.')
      return
    }

    const href = normalizeLink(linkValue)
    if (!href) {
      setLinkError('Enter a valid http, https, or mailto link.')
      return
    }

    editor.chain().focus().setLink({ href }).run()
    setLinkValue('')
    setLinkError('')
    setIsAddingLink(false)
  }

  function toggleLink() {
    if (editor.isActive('link')) {
      editor.chain().focus().unsetLink().run()
      setIsAddingLink(false)
      return
    }

    setLinkValue(editor.getAttributes('link').href || '')
    setLinkError('')
    setIsAddingLink(true)
  }

  return (
    <div className="rich-text-editor">
      <div aria-label="Description formatting" className="rich-text-toolbar" role="toolbar">
        <button
          aria-label="Bold"
          aria-pressed={editor.isActive('bold')}
          className={editor.isActive('bold') ? 'rich-text-tool is-active' : 'rich-text-tool'}
          onClick={() => editor.chain().focus().toggleBold().run()}
          title="Bold"
          type="button"
        >
          <Bold aria-hidden="true" size={15} />
        </button>
        <button
          aria-label="Italic"
          aria-pressed={editor.isActive('italic')}
          className={editor.isActive('italic') ? 'rich-text-tool is-active' : 'rich-text-tool'}
          onClick={() => editor.chain().focus().toggleItalic().run()}
          title="Italic"
          type="button"
        >
          <Italic aria-hidden="true" size={15} />
        </button>
        <button
          aria-label="Underline"
          aria-pressed={editor.isActive('underline')}
          className={editor.isActive('underline') ? 'rich-text-tool is-active' : 'rich-text-tool'}
          onClick={() => editor.chain().focus().toggleUnderline().run()}
          title="Underline"
          type="button"
        >
          <UnderlineIcon aria-hidden="true" size={15} />
        </button>
        <span aria-hidden="true" className="rich-text-toolbar-divider" />
        <button
          aria-label="Bulleted list"
          aria-pressed={editor.isActive('bulletList')}
          className={editor.isActive('bulletList') ? 'rich-text-tool is-active' : 'rich-text-tool'}
          onClick={() => editor.chain().focus().toggleBulletList().run()}
          title="Bulleted list"
          type="button"
        >
          <List aria-hidden="true" size={15} />
        </button>
        <button
          aria-label="Numbered list"
          aria-pressed={editor.isActive('orderedList')}
          className={editor.isActive('orderedList') ? 'rich-text-tool is-active' : 'rich-text-tool'}
          onClick={() => editor.chain().focus().toggleOrderedList().run()}
          title="Numbered list"
          type="button"
        >
          <ListOrdered aria-hidden="true" size={15} />
        </button>
        <span aria-hidden="true" className="rich-text-toolbar-divider" />
        <button
          aria-label={editor.isActive('link') ? 'Remove link' : 'Add link'}
          aria-pressed={editor.isActive('link')}
          className={editor.isActive('link') ? 'rich-text-tool is-active' : 'rich-text-tool'}
          onClick={toggleLink}
          title={editor.isActive('link') ? 'Remove link' : 'Add link'}
          type="button"
        >
          {editor.isActive('link') ? (
            <Unlink aria-hidden="true" size={15} />
          ) : (
            <Link2 aria-hidden="true" size={15} />
          )}
        </button>
      </div>
      <EditorContent editor={editor} />
      {isAddingLink && (
        <div className="rich-text-link-form">
          <input
            aria-label="Link URL"
            autoFocus
            onChange={(event) => {
              setLinkValue(event.target.value)
              setLinkError('')
            }}
            onKeyDown={(event) => {
              if (event.key === 'Enter') applyLink(event)
            }}
            placeholder="https://example.com"
            type="text"
            value={linkValue}
          />
          <button
            className="primary-button"
            onClick={applyLink}
            type="button"
          >
            Add link
          </button>
          <button
            aria-label="Cancel adding link"
            className="icon-button"
            onClick={() => setIsAddingLink(false)}
            type="button"
          >
            ×
          </button>
        </div>
      )}
      {linkError && (
        <p className="rich-text-error" role="alert">
          {linkError}
        </p>
      )}
    </div>
  )
}
