// Hallmark · document: welcome-note · genre: modern-minimal · theme: obsidian

export const getWelcomeNote = () => ({
  title: "Welcome to Notesify",
  tags: ["welcome", "guide"],
  content: `
<h1>Welcome to Notesify</h1>
<p>Most notes get written down once and forgotten. Notesify is built to help you capture ideas quickly, understand hard topics faster, and keep what you learn in memory.</p>

<hr />

<h2>Quick Start: A 60-second test drive</h2>
<p>Everything in this note is interactive. Try these steps to explore your workspace:</p>
<ul data-type="taskList">
  <li data-type="taskItem" data-checked="false"><p>Select any sentence to open the floating bar, test the highlighter, or click <strong>Add as Todo</strong></p></li>
  <li data-type="taskItem" data-checked="false"><p>Select a single word and click <strong>Translate &amp; Define</strong> for instant meanings and translations</p></li>
  <li data-type="taskItem" data-checked="false"><p>Type <code>/</code> on a new line or highlight text and click <strong>Iris</strong> for an explanation</p></li>
  <li data-type="taskItem" data-checked="false"><p>Click <strong>Study</strong> in the top bar to test yourself with Flashcards, Quiz, Teach Back, or a Cheat Sheet</p></li>
  <li data-type="taskItem" data-checked="false"><p>Open <code>⋯</code> in the top bar to add <strong>#tags</strong>, export as <strong>PDF</strong>, or download as <strong>Markdown (.md)</strong></p></li>
</ul>

<hr />

<h2>Study Mode: four ways to remember</h2>
<p>Re-reading pages of notes is the slowest way to learn. Whenever you finish writing, open <strong>Study</strong> at the top of the editor on desktop or mobile:</p>
<ul>
  <li><p><strong>Flashcards:</strong> Reveal answers and grade yourself with <strong>Missed</strong> or <strong>Got it</strong> until every card is mastered.</p></li>
  <li><p><strong>Quiz:</strong> Multiple-choice, true/false, and short-answer questions with explanations.</p></li>
  <li><p><strong>Teach Back (Feynman):</strong> Explain the core idea in your own words without peeking, and Iris highlights what you nailed and what you missed.</p></li>
  <li><p><strong>Cheat Sheet:</strong> A compact summary with key terms, core takeaways, and common pitfalls.</p></li>
</ul>

<hr />

<h2>Meet Iris: your built-in learning partner</h2>
<p>Iris works right inside your notes and in the full-screen chat view. Highlight any text to:</p>
<ul>
  <li><p><strong>Explain simply:</strong> Break down dense paragraphs into plain examples.</p></li>
  <li><p><strong>Summarize in seconds:</strong> Turn long sections into clear takeaways.</p></li>
  <li><p><strong>Connect your notes:</strong> Ask questions across your workspace or create and tag notes directly from chat.</p></li>
</ul>

<hr />

<h2>Offline-first, exportable, and yours</h2>
<p>Write anywhere on desktop, web, or Android. Edits save locally and sync automatically when you are back online (pull down on mobile lists to sync anytime).</p>
<ul>
  <li><p><strong>Import &amp; Export:</strong> Import <code>.md</code>, <code>.txt</code>, and <code>.html</code> files from the home screen or mobile search bar, and export notes to PDF or Markdown anytime.</p></li>
  <li><p><strong>Quick links:</strong> Hold <code>Ctrl</code> (or <code>Cmd</code> on Mac) and click any link in your note to open it.</p></li>
</ul>

<hr />

<h2>Try Study Mode on this example</h2>
<blockquote><p><strong>The Feynman Technique:</strong> The fastest way to test whether you truly understand an idea is to explain it in plain words as if teaching a beginner. Whenever you reach for jargon, you have found a gap in your understanding.</p></blockquote>
<p>Click <strong>Study</strong> in the top bar right now to try <strong>Teach Back</strong> or generate flashcards from this note.</p>

<hr />

<h2>Make it your own</h2>
<p>Keep this note, edit it, or delete it whenever you are ready. Click <strong>New Note</strong> to start writing.</p>
  `,
});
