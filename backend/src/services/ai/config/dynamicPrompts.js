const STUDENT_PROMPTS = [
  "Explain any concept in simple terms",
  "Give me a quick crash course on any subject",
  "Simplify something that feels confusing",
  "Teach me a topic from scratch",
  "Summarize a complex topic quickly",
  "Generate ideas for a project or topic",
  "Turn rough thoughts into structured notes",
  "Help me improve my writing clarity",
  "Give me a structured learning path",
  "Help me plan something from start to finish",
  "Translate complex ideas into plain English",
];

const DEV_PROMPTS = [
  "Explain how a system works",
  "Break down a complex concept",
  "Teach me a new backend concept",
  "How do modern web apps scale?",
  "Explain how APIs work in real-world apps",
  "What happens behind the scenes in a request?",
  "How does authentication actually work?",
  "Explain caching in simple terms",
  "How do databases handle large data?",
  "Compare different backend architectures",
  "How does Docker fit into development?",
  "Explain how frontend and backend connect",
  "What are common system design patterns?",
  "How do real-time systems work?",
  "Explain trade-offs in system design",
  "Help me choose the right tech stack",
  "Optimize frontend performance",
  "Structure a scalable project",
  "Guide me step-by-step to build a feature",
  "Design a backend or system architecture",
  "Help me think through a problem logically",
];

export const getDynamicPrompts = () => ({
  studentPrompts: STUDENT_PROMPTS,
  devPrompts: DEV_PROMPTS,
});
