// Only this small, explicit set of fields can enter a downloaded page.
export const palettes = [
  { name: 'Violet', main: '#4824AB', accent: '#FFDA32', paper: '#F4F2FF' },
  { name: 'Forest', main: '#115946', accent: '#DCF787', paper: '#EFF7EE' },
  { name: 'Marine', main: '#103970', accent: '#74DEEA', paper: '#EFF6FD' },
];
export const limits = { title: 72, intro: 280, tasks: 1200, count: 8 };

export const projectTasks = (lines) => lines.split(/\r\n?|\n/).map(task => task.trim()).filter(Boolean);

export function projectIssue(project) {
  if (!project.title.trim() || project.title.length > limits.title) return 'Write a project title of up to 72 characters.';
  if (!project.intro.trim() || project.intro.length > limits.intro) return 'Add an introduction of up to 280 characters.';
  const count = projectTasks(project.tasks).length;
  if (!count || count > limits.count || project.tasks.length > limits.tasks) return 'Enter 1 to 8 tasks, one per line, up to 1,200 characters total.';
  if (!palettes.some(theme => theme.name === project.palette)) return 'Choose a colour palette.';
  return null;
}

function escapeText(value) {
  return value.trim().replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

// Kept independent of the author's text. The exported page makes no requests or writes to storage.
const checklistScript = `const tasks = Array.from(document.querySelectorAll('input'));
const count = document.getElementById('count');
const progress = document.querySelector('progress');

function update() {
  const done = tasks.filter(task => task.checked).length;
  count.textContent = done + ' of ' + tasks.length + ' done';
  progress.value = done;
}

tasks.forEach(task => task.addEventListener('change', update));
document.querySelector('button').addEventListener('click', () => {
  tasks.forEach(task => { task.checked = false; });
  update();
});
update();`;

export function projectPage(project) {
  const issue = projectIssue(project);
  if (issue) throw new Error(issue);
  const palette = palettes.find(item => item.name === project.palette);
  const title = escapeText(project.title);
  const tasks = projectTasks(project.tasks);
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>${title}</title>
<style>
* { box-sizing: border-box; }
body { margin: 0; padding: 6vh 14px; font: 1rem/1.5 system-ui,sans-serif; color: #101D39; background: ${palette.paper}; }
main { max-width: 36rem; margin: auto; border-radius: 20px; overflow: hidden; background: white; overflow-wrap: anywhere; }
header { padding: 1.5rem; background: ${palette.main}; color: white; }
h1 { font-size: clamp(1.8rem,6vw,2.5rem); margin: 0 0 .5rem; line-height: 1.12; letter-spacing: -.035em; }
p { white-space: pre-line; margin: 0 0 1rem; }
strong { color: ${palette.accent}; }
progress { display: block; margin-top: .5rem; width: 100%; height: .8rem; accent-color: ${palette.accent}; }
progress::-webkit-progress-bar { background: #0004; border-radius: 1rem; }
progress::-webkit-progress-value { background: ${palette.accent}; border-radius: 1rem; }
section { padding: .5rem 1.25rem 1.25rem; }
label { display: flex; gap: .75rem; align-items: center; font-weight: 650; min-height: 3.5rem; padding: .8rem 0; border-bottom: 1px solid #DBDEEA; cursor: pointer; }
input { width: 1.4rem; height: 1.4rem; flex: none; margin: 0; accent-color: ${palette.main}; }
input:checked + span { text-decoration: line-through; color: #4B566E; }
button { cursor: pointer; border: 0; border-radius: .75rem; color: ${palette.main}; background: ${palette.paper}; font: inherit; font-weight: 700; padding: .75rem 1rem; margin-top: 1rem; }
:focus-visible { outline: 3px solid ${palette.main}; outline-offset: 3px; }
</style>
</head>
<body>
<main>
<header>
<h1>${title}</h1>
<p>${escapeText(project.intro)}</p>
<strong id="count" aria-live="polite">0 of ${tasks.length} done</strong>
<progress aria-label="Tasks completed" max="${tasks.length}" value="0"></progress>
</header>
<section aria-label="Checklist">
${tasks.map(task => `<label><input type="checkbox" autocomplete="off"><span>${escapeText(task)}</span></label>`).join('\n')}
<button type="button">Reset checklist</button>
</section>
</main>
<script>
${checklistScript}
</script>
</body>
</html>`;
}

// A student can edit the same checklist in a blank Expo project. Serialize
// only display values, never the current guide or arbitrary executable code.
export function mobileStarter(project) {
  const issue = projectIssue(project);
  if (issue) throw Error(issue);
  const data = {
    title: project.title.trim(), intro: project.intro.trim(), tasks: projectTasks(project.tasks),
    colors: palettes.find(p => p.name === project.palette),
  };
  const literal = JSON.stringify(data, null, 2).replace(/</g, '\\u003c')
    .replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  return `// App.js for a blank Expo React Native project.
// Edit the title, instructions, tasks or colours in this first section.
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

const project = ${literal};

export default function App() {
  const [done, setDone] = useState([]);
  function toggle(index) {
    setDone(list => list.includes(index) ? list.filter(i => i !== index) : [...list, index]);
  }
  return (
    <ScrollView style={{ backgroundColor: project.colors.paper }}
      contentContainerStyle={{ paddingHorizontal: 18, paddingVertical: 64 }}>
      <View style={styles.heading}>
        <Text accessibilityRole="header" style={styles.title}>{project.title}</Text>
        <Text style={{ color: 'white', fontSize: 17 }}>{project.intro}</Text>
        <Text accessibilityLiveRegion="polite" style={{ color: project.colors.accent, fontWeight: 'bold' }}>
          {done.length} of {project.tasks.length} done
        </Text>
      </View>
      {project.tasks.map((task, index) => (
        <Pressable key={index} accessibilityRole="checkbox" accessibilityLabel={task}
          accessibilityState={{ checked: done.includes(index) }} onPress={() => toggle(index)}
          style={styles.row}>
          <Text style={styles.text}>{done.includes(index) ? '✓' : '○'}</Text>
          <Text style={[styles.text, done.includes(index) && styles.done]}>{task}</Text>
        </Pressable>
      ))}
      <Pressable accessibilityRole="button" onPress={() => setDone([])} style={styles.row}>
        <Text style={styles.text}>Reset checklist</Text>
      </Pressable>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  heading: { backgroundColor: project.colors.main, padding: 22, gap: 14, borderRadius: 18 },
  title: { color: 'white', fontWeight: '800', fontSize: 30 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, padding: 16, minHeight: 56,
    marginTop: 10, borderRadius: 12, backgroundColor: 'white' },
  text: { color: project.colors.main, fontSize: 17, fontWeight: '600', flexShrink: 1 },
  done: { textDecorationLine: 'line-through' },
});
`;
}
