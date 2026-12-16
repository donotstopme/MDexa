/** User manual, English version (same sections, ids and {{ico:…}}, {{pri:…}}, {{tam:…}}, {{estrella}} markers as manualPlantilla.ts). Button and window names match the English interface texts; the .md file itself is always saved in Spanish. */
export const MANUAL_PLANTILLA_EN = `<div class="manual">
  <h1>User manual</h1>
  <p class="sub" style="color:var(--muted);margin:0">MDexa · version {{ver}} · {{fecha}}</p>
  <p class="sub" style="color:var(--muted)">MDexa: team activities in a shared <code>.md</code> file.</p>
  <nav><a href="#man-0">What it is for</a><a href="#man-1">Getting started</a><a href="#man-2">Teamwork</a><a href="#man-3">Activities</a><a href="#man-4">Sizes</a><a href="#man-5">Statuses and colors</a><a href="#man-6">Editing in the table</a><a href="#man-7">Project goal</a><a href="#man-8">Filters</a><a href="#man-9">Report</a><a href="#man-10">When you open the app</a><a href="#man-11">File format</a><a href="#man-12">Shortcuts</a><a href="#man-13">FAQ</a><a href="#man-14">Favorites</a><a href="#man-15">Businesses panel</a><a href="#man-16">Icons</a><a href="#man-17">Timeline</a><a href="#man-18">Board</a><a href="#man-19">My activities</a><a href="#man-20">Calendar</a><a href="#man-21">What’s new</a><a href="#man-22">Notes</a><a href="#man-23">Activity log</a><a href="#man-24">Backups</a><a href="#man-25">New sprint</a><a href="#man-26">Metrics</a><a href="#man-27">Multiple selection</a><a href="#man-28">MDexa versions</a><a href="#man-29">Progress chart</a><a href="#man-30">Import and export</a><a href="#man-31">Priority and labels</a><a href="#man-32">Images</a><a href="#man-33">Light and dark mode</a><a href="#man-34">Dependencies</a><a href="#man-35">Subtasks</a><a href="#man-36">Undo</a><a href="#man-37">Columns and businesses</a><a href="#man-38">Weekly report</a><a href="#man-39">Manage labels</a><a href="#man-40">Mentions</a><a href="#man-41">Recurring activities</a><a href="#man-42">Presentation mode</a><a href="#man-43">Workload by person</a><a href="#man-44">Export to calendar</a><a href="#man-45">Milestones and phases</a><a href="#man-46">Customize</a><a href="#man-47">Notices</a><a href="#man-48">Language</a><a href="#man-49">Portfolio</a></nav>

  <h2 id="man-0">What it is for</h2>
  <p>It keeps track of the activities of one or several businesses: what has to be done, who does it, how long it takes, when it starts and ends, and what status it is in. Everything is stored in a single <code>.md</code> file that can live in a shared folder (OneDrive, Google Drive, Dropbox or a network folder), so the whole team works on the same file.</p>

  <h2 id="man-1">Getting started</h2>
  <ol>
    <li>Open the desktop app or, in the browser, the app page with <b>Chrome</b> or <b>Edge</b> (in other browsers you can only edit a local copy: see the FAQ).</li>
    <li>The first time you are about to edit, it asks for your name: it lets others know who is editing and who made each change.</li>
    <li>If the team file already exists, use <b>Open .md</b> and choose it in the shared folder.</li>
    <li>If it is a new project, use <b>More → New .md</b>: set the project name and the <b>goal</b> (start and end dates, both required) and choose where to save it.</li>
  </ol>

  <h2 id="man-2">Teamwork: taking and releasing the file</h2>
  <p>The file status is in the <b>top bar</b>, which changes color: <b>blue</b> if it is free, <b>green</b> if you have it, <b>orange</b> if someone else has it (with their name, since when and their last activity) and <b>gray</b> if you can only read it (file from a newer version, or a browser without write permission). Hover over the status to see the explanation. From <b>Open</b> to the right, the buttons show only their icon; when you hover over one (or reach it with the Tab key) a box appears explaining what it does.</p>
  <p>When you scroll down and the top bar is no longer visible, a <b>floating button</b> appears in the corner with the status color (it says <i>Editing</i> or the name of whoever is editing, and how many updates there are). Clicking it opens a panel with who is editing, take or release the file, undo, <b>New activity</b>, all the bar buttons and <b>Back to top</b>. It closes with <kbd>Esc</kbd> or by clicking outside.</p>
  <p>To prevent two people from editing at the same time, the file works with a <b>lock</b>:</p>
  <ul>
    <li><b>Read only</b> (when opening): you can see everything, filter and produce reports. The view refreshes by itself every 15 seconds; you can also use <b>Refresh</b>.</li>
    <li><b>Take to edit</b>: writes your name into the file. While you hold it, nobody else can edit it; the others will see “<i>Your name</i> is editing”.</li>
    <li>While you edit, <b>every change is saved to the file immediately</b>. There is no Save button to press.</li>
    <li><b>Release file</b>: free it when you finish so someone else can take it.</li>
    <li>After <b>5 minutes without changes from you</b>, the file is <b>released automatically</b> and a notice appears; take it again to keep editing. The heartbeats that keep the lock alive do not count as activity.</li>
    <li>If someone closes the browser without releasing, after <b>5 minutes</b> without activity the others can <b>Take anyway</b>.</li>
    <li>If you reload the page while you were editing, you will see “The file is still taken in your name” with the options <b>Keep editing</b> or <b>Release file</b>.</li>
  </ul>
  <p class="nota">Take the file only while you are going to edit and release it when you are done. If the shared folder is slow to sync, two people could manage to take it almost at the same time.</p>

  <h2 id="man-3">Activities</h2>
  <p>With the file taken, use <b>+ New</b>. A window opens with these fields (<b>status</b>, <b>priority</b> and <b>size</b> are chosen by clicking their button; with the keyboard, use the arrow keys; <kbd>Ctrl</kbd>+<kbd>Enter</kbd> saves from any field):</p>
  <table><tbody>
    <tr><td><b>Business</b> <span class="es-rojo">*</span></td><td>Required. Groups the activities. It autocompletes with the existing businesses.</td></tr>
    <tr><td><b>Activity</b> <span class="es-rojo">*</span></td><td>Required. Description of what has to be done.</td></tr>
    <tr><td><b>Size</b></td><td>How long it takes (see <a href="#man-4" style="color:var(--accent)">Sizes</a>).</td></tr>
    <tr><td><b>Owner</b></td><td>Who does it. Optional.</td></tr>
    <tr><td><b>Start / end date</b></td><td>Optional. If the end date passes without it being finished, it is marked <span class="chip venc">Overdue</span>.</td></tr>
    <tr><td><b>Status</b></td><td>See <a href="#man-5" style="color:var(--accent)">Statuses and colors</a>. When you mark it <b>Done</b>, the date it was finished is recorded.</td></tr>
  </tbody></table>
  <h3>Several activities at once</h3>
  <p>Type or paste a list in the Activity field, one per line. When you save, it asks whether it is <b>a single</b> activity with several lines or <b>several activities</b>. If they are several, they all share business, owner, size, dates and status. Bullets and numbers at the start (<code>-</code>, <code>*</code>, <code>1.</code>) are removed automatically.</p>
  <p><b>Save and add another</b> keeps the business and the owner so you can keep entering activities.</p>
  <h3>Duplicating activities</h3>
  <p>With the file taken, the <b>Duplicate</b> button of an activity (in the list or in its window) opens <b>New activity</b> already filled in: change what you need and save; if you cancel, nothing is created. For several, select them and press <b>Duplicate</b> in the bar at the bottom: choose the target business (the same as each one, or one or several), how many days to shift the dates and the status, and press <b>Create copies</b>; they stay selected so you can keep adjusting them.</p>
  <ul>
    <li>Name, business, owner, size, priority, labels, dates, dependencies and subtasks (unchecked) are copied. Notes, images, history and the date it was finished are not copied.</li>
    <li>Copies start as <b>Planned</b>. In the same business, their name ends with <b>(copy)</b>.</li>
    <li>If you copy activities that depend on each other together, the copies depend on each other.</li>
    <li>The milestone is kept only if it is still open and includes the copy’s business. Repetition is copied only when you duplicate a single activity.</li>
  </ul>
  <h3>Editing, cancelling or deleting</h3>
  <p><b>Edit</b> opens the same window with the activity’s data. If an activity will no longer be done, mark it as <b>Cancelled</b> instead of deleting it: that way it stays on record in the report and does not count toward progress.</p>

  <h2 id="man-4">Sizes</h2>
  <p>The bar icon grows with the size of the activity:</p>
  <table><thead><tr><th>Size</th><th>Duration</th><th>Estimated hours (max.)</th></tr></thead><tbody>
    <tr><td>{{tam:XS}}</td><td>Under 1 hour</td><td>1 h</td></tr><tr><td>{{tam:S}}</td><td>Under 4 hours</td><td>4 h</td></tr><tr><td>{{tam:M}}</td><td>Up to 1 day</td><td>8 h</td></tr><tr><td>{{tam:L}}</td><td>Up to 2 days</td><td>16 h</td></tr><tr><td>{{tam:XL}}</td><td>Up to 1 week · should be split</td><td>40 h</td></tr>
  </tbody></table>
  <p class="nota"><b>XL</b> should not exist: an activity that takes a week is hard to follow. Split it into smaller activities (edit it, write its parts one per line and choose “They are several activities”).</p>

  <h2 id="man-5">Statuses and colors</h2>
  <p>The whole row is painted in the color of its status:</p>
  <table><tbody><tr><td><span class="muestra f-gris"></span><b class="es-gris">Backlog</b></td><td>Waiting to be planned: it has no plan or start date yet. It does not count in the progress metrics.</td></tr><tr><td><span class="muestra f-azul"></span><b class="es-azul">Planned</b></td><td>Already planned: it has an owner or dates, but has not started.</td></tr><tr><td><span class="muestra f-amar"></span><b class="es-amar">In progress</b></td><td>It is being worked on.</td></tr><tr><td><span class="muestra f-verde"></span><b class="es-verde">Done</b></td><td>It was completed. The date it was finished is recorded.</td></tr><tr><td><span class="muestra f-rojo"></span><b class="es-rojo">Cancelled</b></td><td>It will no longer be done. It does not count toward progress.</td></tr></tbody></table>
  <p>The <span class="chip venc">Overdue</span> label appears in addition to the status when the end date has passed and the activity is neither done nor cancelled.</p>
  <p class="nota">The <code>.md</code> file always stores the statuses in Spanish (<code>Backlog</code>, <code>Planeado</code>, <code>En progreso</code>, <code>Terminado</code>, <code>Cancelado</code>), whatever language the interface is in.</p>

  <h2 id="man-6">Editing in the table</h2>
  <p>With the file taken you can change the <b>size</b>, <b>owner</b>, <b>dates</b> and <b>status</b> directly in the table. The change is saved immediately and the cell lights up in green. Clicking the owner field opens the list of people: pick one, or type to filter it or enter a new name (<kbd>↑</kbd> <kbd>↓</kbd> move through the list, <kbd>Enter</kbd> confirms and <kbd>Esc</kbd> undoes). The activity text and the business are changed with <b>Edit</b>.</p>

  <h2 id="man-7">Project goal</h2>
  <p>It is the period in which development must be completed. It is set when the file is created and can be changed with <b>Edit goal</b> (with the file taken). Above the table, the <b>elapsed time</b> is compared against the <b>finished activities</b> and the pace is shown: <span class="es-verde">On track</span>, <span class="es-amar">Slightly behind</span> or <span class="es-rojo">Behind</span>.</p>
  <p>With <b>Compact</b> the block shrinks to three lines: the <b>time</b> bar and the <b>done</b> activities bar line up (if the green one lags behind the blue one, you are behind); the <b>milestones</b> appear as diamonds on their date over the time bar, with a line on today’s date; and below you see the next two milestones, starting with the overdue ones. Clicking a diamond or a milestone opens it; a diamond with a number groups several close ones, and the dimmed ones at an end fall outside the goal period. With <b>Expand</b> the progress chart, <b>Edit goal</b> and <b>New milestone</b> come back. Your choice is remembered in this browser.</p>

  <h2 id="man-8">Filters and grouping</h2>
  <p>When you <b>reload the page</b> (F5), the view, the search, the filters and the grouping are kept. Search and filters are remembered per file in this browser.</p>
  <p>The <b>search box</b> (<kbd>/</kbd> key) finds text in the activity name, the business, the owner, the <b>labels</b>, the <b>subtasks</b> and the <b>notes</b>, regardless of accents or capitalization. If you type several words, all of them must be present (in any of those places). <code>#12</code> finds activity 12. Matches are highlighted, and if what was found is in a note, subtask or label, below the activity you can see where it came from; clicking there opens the note or the subtasks.</p>
  <p>Search by text or filter by business, owner, status (includes <i>Overdue</i> and <i>With updates</i>) and size.</p>
  <ul>
    <li>Each filter lets you <b>choose several options</b>: tick the boxes you want (for example, <i>Planned</i> and <i>In progress</i>, or two owners). With nothing ticked, everything is shown.</li>
    <li>Hover over an option and use <b>only</b> to keep just that one. <b>Clear filter</b> shows everything again. An active filter is highlighted in blue.</li>
    <li>The <b>Backlog</b> checkbox hides or shows the activities in <b class="es-gris">Backlog</b> in all views (also its column on the Board). The number shows how many there are. It is remembered in your browser. If you choose <i>Backlog</i> in the status filter, they are shown even if the checkbox is unticked.</li>
  </ul>
  <p><b>Group by</b> (to the right of the search box) arranges the list, the board and the timeline into groups by <b>business</b>, <b>owner</b>, <b>priority</b>, <b>status</b> or <b>label</b>, or ungrouped. It is remembered in your browser. When grouping by label, an activity with several labels appears under each one. On the board you can drag a card to another lane to change its owner or priority (or its business, if you group by business). If you do not group by business, the list shows the Business column and the businesses panel works as a filter.</p>
  <p>By default the table is grouped by business; click a group’s header to collapse it. Choose <b>Ungrouped</b> in <b>Group by</b> to see a flat list. Click a column title to sort. To sort by <b>several columns</b> (for example, priority and then owner), hold <b>Shift</b> while clicking the next one: small numbers show the order of the criteria. With Shift, another click on the same column reverses it and one more removes it; a click without Shift sorts by a single column again.</p>

  <h2 id="man-9">Report</h2>
  <p>The <b>Report</b> button generates:</p>
  <ul>
    <li>General summary: goal, pace, count by status, overdue and late-finished activities.</li>
    <li>Alerts: overdue, XL activities, without size, without owner, without date or outside the goal.</li>
    <li>Progress by owner and by business, with completion percentage.</li>
    <li>Size and effort: total estimated hours, done and still to do, also per person.</li>
    <li>Finished activities (on time or with days of delay), unfinished ones (how much is left or how long they have been overdue) and cancelled ones.</li>
    <li><b>Who did what</b>: per person, what they finished and what they still have pending.</li>
  </ul>
  <p>It can be <b>printed or saved as PDF</b>, or downloaded as <b>.html</b> or <b>.md</b>.</p>

  <h2 id="man-10">When you open the app</h2>
  <p><b>Desktop app:</b> on start it reopens the last file you used, and when another person saves changes to the file you see them instantly (without waiting for the automatic refresh).</p>
  <p><b>In the browser:</b> the browser remembers the last files you opened. <b>Open .md</b> shows that list; pick one or use <b>Browse…</b> to open another. The × removes a file from the list (it does not delete it). When you reload the page (<kbd>F5</kbd>) the last file opens again if the browser keeps the permission; if not, the <b>Last opened</b> notice appears with a <b>Reopen</b> button (if Chrome offers “Allow on every visit”, accept it so it opens by itself). What is also remembered on your computer: your name, the view, the on-screen filters, your favorites, what you have already seen (for What’s new) and the backups.</p>

  <h2 id="man-11">The .md file format</h2>
  <p>The file is plain Markdown; it can be read in any editor, GitHub or Obsidian. If you edit it by hand, respect this format. <b>The file is always saved in Spanish</b> (headers, keys, statuses and priorities), whatever language the interface is in, so everyone can open it, whichever language they use:</p>
  <pre>- Proyecto: Lanzamiento sucursales
- Meta inicio: 2026-10-15
- Meta fin: 2026-11-30
- En edición: Ana López | 2026-10-29T15:00:00Z | 2026-10-29T15:05:00Z

| ID | Negocio | Actividad | Tamaño | Prioridad | Responsable | Inicio | Fin | Estado | Terminada | Etiquetas |
|---|---|---|---|---|---|---|---|---|---|---|
| 1 | Tienda Centro | Revisar presupuesto | M | Alta | Carlos Ruiz | 2026-10-26 | 2026-10-28 | Terminado | 2026-10-28 | finanzas, cliente |

## Etiquetas

- finanzas | verde</pre>
  <p>Since v1.30 the table ends with the <code>Repite</code> column (for example <code>Cada semana</code>) for recurring activities.</p>
  <p>Since v1.22 the table ends with the <code>Depende de</code> column with the numbers of the earlier activities, for example <code>#9, #12</code>.</p>
  <ul>
    <li>The <code>En edición</code> line exists only while someone has the file taken.</li>
    <li>Labels are separated by commas. The <code>## Etiquetas</code> section stores only the colors someone chose by hand; the others get an automatic color based on their name.</li>
    <li>Line breaks inside an activity are stored as <code>&lt;br&gt;</code>.</li>
    <li>Files from earlier versions open without problems: <i>Pendiente / Sin estado / Por iniciar</i> become <b>Backlog</b>, <i>En proceso</i> becomes <b>En progreso</b> and <i>Completada</i> becomes <b>Terminado</b>.</li>
  </ul>

  <h2 id="man-12">Shortcuts</h2>
  <p>In this manual, type in <b>Search the manual</b> (above) to see only the sections that mention that word; <kbd>Enter</kbd> jumps to the next match and <kbd>Esc</kbd> clears the search.</p>
  <p>Press <kbd>?</kbd> at any time (or <b>More → Keyboard shortcuts</b>) to see the list. They work when you are not typing in a field.</p>
  <table><tbody>
    <tr><td><kbd>N</kbd></td><td>New activity (with the file taken).</td></tr>
    <tr><td><kbd>/</kbd></td><td>Go to the activity search box. <kbd>Esc</kbd> clears what you typed and leaves the search box.</td></tr>
    <tr><td><kbd>1</kbd> to <kbd>6</kbd></td><td>Switch view: List, Timeline, Board, Calendar, My activities and Workload.</td></tr>
    <tr><td><kbd>Ctrl</kbd>+<kbd>K</kbd></td><td>Switch project or portfolio (opens the title tree; it works even while typing in a field).</td></tr>
    <tr><td><kbd>?</kbd></td><td>Show the shortcuts.</td></tr>
    <tr><td><kbd>F</kbd></td><td>Full screen without changing anything in the view ({{ico:expandir:13}} button at the top right). <kbd>F</kbd> again to leave. In full screen, <kbd>Esc</kbd> first closes the window or list you have open; if there is none, it leaves full screen (you can also hold <kbd>Esc</kbd> down).</td></tr>
    <tr><td><kbd>P</kbd></td><td>Presentation mode for meetings.</td></tr>
    <tr><td><kbd>Ctrl</kbd>+<kbd>Enter</kbd></td><td>Save the activity in the window.</td></tr>
    <tr><td><kbd>Enter</kbd> / <kbd>Esc</kbd></td><td>Confirm / undo when editing the owner in the table.</td></tr>
    <tr><td><kbd>Ctrl</kbd>+<kbd>S</kbd></td><td>Force a save (normally not needed).</td></tr>
    <tr><td><kbd>Esc</kbd></td><td>Close a window.</td></tr>
    <tr><td><kbd>Ctrl</kbd>+<kbd>Z</kbd></td><td>Undo the last change (with the file taken).</td></tr>
    <tr><td><kbd>Ctrl</kbd>+<kbd>Y</kbd> or <kbd>Ctrl</kbd>+<kbd>Shift</kbd>+<kbd>Z</kbd></td><td>Redo.</td></tr>
  </tbody></table>

  <h2 id="man-13">Frequently asked questions</h2>
  <h3>It will not let me take the file</h3>
  <p>Someone else has it taken; their name appears in the top bar (in orange). Ask them to release it, or wait 5 minutes if they closed without releasing it.</p>
  <h3>Does it work in Firefox or Safari?</h3>
  <p>Yes, with limits: those browsers do not allow writing to the shared file or using the lock. When you open a file the <b>Edit</b> button appears and you work on a <b>local copy</b>: the bar says <b>Editing a local copy</b> and, until you download it, <b>There are changes not downloaded</b>. Changes are saved only in this browser; to share them use <b>More → Download .md copy</b> and replace the team’s file. Since there is no lock, <b>the last copy uploaded overwrites the other</b> if two people edit at the same time. <b>Leave editing</b> goes back to reading (it asks you to confirm if there are changes not downloaded), and when you close or reload the page the browser warns you if changes are still not downloaded. When you open the page again, the last copy saved in this browser is shown, which may not be the most recent. The Portfolio and images are not available. For teamwork use Chrome or Edge, or the desktop app.</p>
  <h3>I opened the app and it does not show my file</h3>
  <p>In the browser you have to open it every time with <b>Open .md</b>. In the desktop app the last file is opened; if it was moved, renamed or deleted, open it again with <b>Open .md</b>.</p>
  <h3>I lost changes</h3>
  <p>Every change is written to the file immediately. If someone else took the file because yours had been inactive for 5 minutes, the last thing that managed to be saved is kept.</p>

  <h2 id="man-14">Favorites</h2>
  <p>Click the star <span style="color:#f0b400;vertical-align:-3px">{{estrella}}</span> on any activity to mark it as a favorite. Your favorites appear <b>at the very top</b>, in the <b>My favorites</b> group (or at the start of the list if you do not group by business). Click again to remove it.</p>
  <ul>
    <li>They are <b>personal</b>: they are stored in your browser, not in the <code>.md</code>. Others do not see them and you do not need to take the file to mark them.</li>
    <li>They are stored per file: each <code>.md</code> has its own favorites.</li>
    <li>If you switch browser or computer, or clear the browser data, favorites are not kept.</li>
  </ul>

  <h2 id="man-15">Businesses panel</h2>
  <p>On the left is the list of businesses; on the right, the activities.</p>
  <ul>
    <li>Each business shows how many activities it has finished out of the total (not counting Backlog or cancelled ones), a progress bar and, in red, how many it has overdue.</li>
    <li><b>Click a business</b> to go straight to its activities. If it was collapsed, it opens.</li>
    <li><b>All businesses</b> takes you back to the start; <b>My favorites</b> takes you to your favorites.</li>
    <li>If you do not group by business (in <b>Group by</b>), the panel works as a <b>filter</b>: clicking a business shows only its activities.</li>
    <li>Businesses in gray have no activities matching the current filters.</li>
    <li>With the {{ico:izq:14}} button next to the <b>Businesses</b> title you can <b>collapse the panel</b>: only each business’s initials remain (for example <b>TC</b> for Tienda Centro), a small progress bar and, in red, how many it has overdue. Hover over it to see the full name. With {{ico:der:14}} you expand it again. The browser remembers how you left it.</li>
  </ul>

  <h2 id="man-16">Icons</h2>
  <table><tbody>
    <tr><td style="width:40px">{{ico:carpeta:18}}</td><td>Open a .md file</td></tr><tr><td style="width:40px">{{ico:nuevo:18}}</td><td>Create a new file</td></tr><tr><td style="width:40px">{{ico:refrescar:18}}</td><td>Read the file again</td></tr><tr><td style="width:40px">{{ico:grafica:18}}</td><td>Generate the report</td></tr><tr><td style="width:40px">{{ico:libro:18}}</td><td>Open this manual</td></tr><tr><td style="width:40px">{{ico:ojo:18}}</td><td>You are in read-only mode</td></tr><tr><td style="width:40px">{{ico:lapiz:18}}</td><td>Take to edit · edit an activity</td></tr><tr><td style="width:40px">{{ico:candado:18}}</td><td>Someone else is editing</td></tr><tr><td style="width:40px">{{ico:abierto:18}}</td><td>Release the file</td></tr><tr><td style="width:40px">{{ico:mas:18}}</td><td>New activity</td></tr><tr><td style="width:40px">{{ico:basura:18}}</td><td>Delete</td></tr><tr><td style="width:40px">{{ico:calendario:18}}</td><td>Edit the project goal</td></tr><tr><td style="width:40px">{{ico:tienda:18}}</td><td>Business</td></tr><tr><td style="width:40px">{{ico:impresora:18}}</td><td>Print or save as PDF</td></tr><tr><td style="width:40px">{{ico:descargar:18}}</td><td>Download</td></tr><tr><td style="width:40px">{{ico:usuario:18}}</td><td>Your name in this browser</td></tr><tr><td style="width:40px">{{ico:archivo:18}}</td><td>Open file</td></tr>
    <tr><td><span class="estrella on" style="padding:0">{{estrella}}</span></td><td>Favorite (just for you)</td></tr>
  </tbody></table>

  <h2 id="man-17">Timeline (Gantt)</h2>
  <p>Above the table choose <b>{{ico:lista:14}} List</b> or <b>{{ico:gantt:14}} Timeline</b>. The timeline shows each activity as a bar from its start date to its end date, grouped by business, with the same filters as the list. The browser remembers the view you chose.</p>
  <ul>
    <li>Bars have the <b>color of their status</b>; cancelled ones look striped and overdue ones have a red outline.</li>
    <li>The <b>red line</b> is today. The <b>goal period</b> is marked with dotted blue lines and a light blue background.</li>
    <li>Weekends are shaded in gray.</li>
    <li>An activity with <b>only one date</b> is shown as a diamond; one <b>with no dates</b> says “No dates”.</li>
    <li>In each group, a thin gray bar shows the period covered by all its activities.</li>
    <li>Change the scale with <b>Day</b>, <b>Week</b> or <b>Month</b>. When you enter, the view is centered on today.</li>
    <li>The businesses panel also works here: clicking a business takes you to it.</li>
  </ul>
  <h3>Moving dates with the mouse (with the file taken)</h3>
  <ul>
    <li><b>Drag a bar</b> to move it whole (changes start and end, keeps the duration).</li>
    <li><b>Drag the left or right end</b> to change only the start or the end date.</li>
    <li>While dragging you see the new dates next to the cursor; <kbd>Esc</kbd> cancels.</li>
    <li><b>Clicking a bar</b> (without dragging) opens the window to edit it.</li>
    <li>On an activity <b>with no dates</b>, click the day where you want to schedule it. If it is only missing one date, the click fills it in.</li>
    <li>Every change is saved to the file immediately, just like in the list.</li>
  </ul>

  <h2 id="man-18">Board (Kanban)</h2>
  <p>Choose <b>{{ico:tablero:14}} Board</b> to see the activities as cards in columns by status: <b class="es-gris">Backlog</b>, <b class="es-azul">Planned</b>, <b class="es-amar">In progress</b>, <b class="es-verde">Done</b>, <b class="es-rojo">Cancelled</b>. Each column shows how many activities it has.</p>
  <ul>
    <li>With <b>Group by</b> business (or owner, priority, status or label), each group is a horizontal <b>lane</b> with its five columns; click the lane title to collapse it. Your favorites have their own lane at the top.</li>
    <li>Each card shows the activity, size, owner, dates, the <span class="chip venc">Overdue</span> label and the date it was finished.</li>
    <li>With the file taken, <b>drag a card</b> to another column to change its status. If you drop it in another business’s lane, its business also changes.</li>
    <li>When you move it to <b>Done</b>, today’s date is recorded as the finish date.</li>
    <li><b>Clicking a card</b> opens the window to edit it.</li>
    <li>On a phone the columns slide sideways. Dragging is not available on touch screens: tap the card and change the status in the window.</li>
    <li>The order of cards within a column follows the order chosen in the list (by default, start date); no manual order is saved.</li>
  </ul>

  <h2 id="man-19">My activities</h2>
  <p>Choose <b>{{ico:usuario:14}} My activities</b> to see only the activities where you are the owner, sorted by urgency according to their end date:</p>
  <ul>
    <li><b class="es-rojo">Overdue</b>, <b class="es-amar">Due today</b>, <b class="es-azul">This week</b> (until Sunday), <b class="es-azul">Next week</b>, <b>Later</b> and <b>No end date</b>.</li>
    <li><b class="es-verde">Done in the last 7 days</b> appears collapsed; click its title to see it. Any section can be collapsed.</li>
    <li>Above you see a summary: how many you have to do, in progress, overdue, those due this week, the maximum pending effort (according to size) and your percentage done.</li>
    <li>With the file taken, each card has quick buttons: <b>Start</b> (moves to In progress) and <b>Finish</b> (moves to Done with today’s date). Click the card to edit it.</li>
    <li>In the <b>person</b> selector (next to the search box) you can choose another team member to review their workload.</li>
    <li>Your name is used (the one you gave when opening the page). The activity’s owner must be written the same way, regardless of capitalization or accents.</li>
    <li>The text, business, status and size filters still apply; the businesses panel works as a filter in this view.</li>
  </ul>

  <h2 id="man-20">Calendar</h2>
  <p>Choose <b>{{ico:calendario:14}} Calendar</b> to see a whole month (Monday to Sunday) with each activity on the day of its <b>end date</b>.</p>
  <ul>
    <li>Each activity appears as a tag in the <b>color of its status</b>, with its business’s initials and its size. Overdue ones have a red outline, finished ones a ✓ and cancelled ones are struck through. Hover over it to see all the details.</li>
    <li>Use <b>{{ico:ant:14}}</b> and <b>{{ico:sig:14}}</b> to change month and <b>Today</b> to return to the current month. Today is marked with a red circle.</li>
    <li>Days inside the goal have a blue line on top; the first and last day of the goal say <b>Goal start</b> and <b>Goal end</b>.</li>
    <li>If a day has more than 4 activities, use <b>+N more</b> to see them all.</li>
    <li>Below are the activities <b>with no end date</b> (not counting cancelled ones).</li>
    <li>Above you see how many activities are due this month, by status. Filters and the businesses panel work as a filter.</li>
  </ul>
  <h3>With the file taken</h3>
  <ul>
    <li><b>Drag an activity to another day</b> to change its end date. If the new date falls before the start, the start is adjusted to the same day.</li>
    <li>Drag an activity <b>with no end date</b> to a day to assign one; drop one from the calendar onto the “No end date” area to remove it.</li>
    <li><b>Click an activity</b> to edit it; <b>click an empty space on a day</b> to create a new activity with that end date.</li>
  </ul>

  <h2 id="man-21">What’s new since your last visit</h2>
  <p>MDexa remembers, in your browser, how the activities were the last time you saw the file. When you open it again it shows you what <b>other people</b> have changed since then.</p>
  <ul>
    <li>The <b>{{ico:campana:14}} What’s new</b> button shows a red number with the amount of changes. When you open it you see the <b>modified</b> activities (with each field that changed: <i>Status: <s>Planned</s> → Done</i>), the <b>new</b> ones and the <b>deleted</b> ones.</li>
    <li>In all views, activities with changes carry the <span class="nov-mark nueva">New</span> or <span class="nov-mark cambio">Changed</span> mark (hover over it to see what changed). In the calendar they are marked with a dot.</li>
    <li>Click an item to <b>go to that activity</b> in the current view; it is highlighted for a moment.</li>
    <li><b>Show only what’s new</b> filters the view (you can also choose “With updates” in the status filter).</li>
    <li>Mark each one as seen with {{ico:check:14}}, or all of them with <b>Mark all as seen</b>.</li>
    <li>If you were in the file for <b>at least one minute</b>, when you close it, reload it or open another one, everything that was there is considered seen. This way, reloading the page by accident does not erase the updates.</li>
    <li><b>Your own changes are not updates</b>: what you edit is recorded as seen immediately.</li>
    <li>If a teammate changes something while you have the file open, a notice appears when the view refreshes.</li>
    <li>The first time you open a file in a browser there are no updates: that moment is taken as the starting point.</li>
    <li>The <b>new notes</b> from other people also appear here, with their text. Click one to open that activity’s conversation.</li>
  </ul>

  <h2 id="man-22">Notes</h2>
  <p>Each activity can have notes or comments, with their author, date and time, like a conversation.</p>
  <ul>
    <li>Next to each activity’s name is the {{ico:nota:14}} button with the number of notes; if it has none yet, it appears when you hover over the activity. In the calendar the number is shown next to the tag (in read-only mode, click it to open its notes). There is also a <b>Notes</b> button in the edit window.</li>
    <li>The button turns blue when there are new notes from other people.</li>
    <li>Type in the box below and press <b>Add note</b> (or <kbd>Ctrl</kbd>+<kbd>Enter</kbd>). The note is signed with your name.</li>
    <li><b>You do not need to take the file</b> to comment: if nobody is editing it, the note is saved straight into the shared file. If someone has it taken, wait for them to release it (your text is not lost while the window stays open).</li>
    <li>You can delete <b>your own</b> notes with {{ico:basura:13}}.</li>
    <li>If an activity is deleted, its notes are deleted too.</li>
    <li>In the .md file, notes are stored at the end, in a <code>## Notas</code> section, one per line: <code>- #ID | date | author | text</code>.</li>
  </ul>

  <h2 id="man-23">Activity log</h2>
  <p>Every change someone makes with the file taken is recorded: <b>who</b>, <b>when</b>, <b>which activity</b> and <b>what changed</b> (from which value to which value). Creating or deleting activities and changing the goal are also recorded.</p>
  <ul>
    <li>Open it with the <b>{{ico:reloj:14}} Activity log</b> button. Entries appear from newest to oldest, grouped by day.</li>
    <li>Filter by <b>person</b>, by <b>period</b> (today, 7 days, 30 days or all) or search by text. Click an activity’s name to go to it.</li>
    <li>To see the history of <b>a single activity</b>, open it with Edit and use the <b>History</b> button.</li>
    <li><b>Download .csv</b> exports the filtered entries so you can open them in Excel.</li>
    <li><b>What’s new</b> now says who made each change (“Changed by Luis Méndez · 10 min ago”), and also shows whether someone changed the goal.</li>
    <li>The <b>Report</b> includes “Team activity” (each person’s actions in the last 7 days) and, for finished activities, who marked them as Done.</li>
    <li>Several consecutive changes by the same person to the same activity, less than 3 minutes apart, are merged into a single entry (for example, when dragging a bar several times). If you change something and put it back as it was, no record is left.</li>
    <li>The last 3000 entries are kept. Activity numbers are not reused, so the history does not get mixed up.</li>
    <li>In the .md the log is stored at the end, in the <code>## Bitácora</code> section: <code>- date | author | #ID | action | detail</code>.</li>
    <li><b>Important:</b> the whole team must use this same version of MDexa. An earlier version does not know the log and would erase it when saving.</li>
  </ul>

  <h2 id="man-24">Backups</h2>
  <p>Your browser saves copies of the file automatically, so you can go back if someone deletes or changes something by mistake. Open them in <b>{{ico:puntos:14}} More → {{ico:capas:14}} Backups</b>.</p>
  <ul>
    <li>A copy is saved <b>when the file is opened</b>, when <b>changes arrive</b> from someone else, <b>before editing</b>, <b>when the file is released</b>, <b>every 10 minutes</b> while you edit and before restoring or creating a sprint. Only if the content changed since the previous copy.</li>
    <li>The last 40 copies of each file are kept.</li>
    <li>Each copy shows when and why it was saved and how different it is from the current version: how many activities <span class="t-ok">would be recovered</span>, how many <span class="t-dan">would be removed</span> and how many <span class="t-warn">would change</span>. With <b>View differences</b> you see the detail per activity.</li>
    <li><b>Restore</b> brings the activities and the goal back as they were in that copy. It needs to take the file (it does so by itself if it is free). The current <b>notes</b> and <b>activity log</b> are kept, and the restoration is recorded in the log with each activity that changed.</li>
    <li><b>Download</b> saves that copy as a .md on your computer, without touching the shared file.</li>
    <li>Backups live on <b>your computer</b> (in the browser storage or, in the desktop app, in its data folder): each person has their own. If a teammate deleted something and you do not have the copy, ask whoever opened the file before.</li>
  </ul>

  <h2 id="man-25">New sprint</h2>
  <p>At the end of a period, use <b>{{ico:puntos:14}} More → {{ico:sprint:14}} New sprint</b> to create a new file from the current one with whatever you want to carry over.</p>
  <ul>
    <li><b>Name and goal:</b> the next sprint number is suggested (if the name says “Sprint 3”, the new one will be “Sprint 4”) along with a goal that starts the day after the current one, with the same duration. The dates are required.</li>
    <li><b>Statuses to copy:</b> by default the <b>Backlog</b>, <b>Planned</b> and <b>In progress</b> activities are copied; finished and cancelled ones stay in the previous sprint. You can tick or untick any status.</li>
    <li><b>Businesses:</b> choose which businesses to copy from (all by default).</li>
    <li><b>Options:</b> copy their notes, remove start and end dates to plan them again, and return the “In progress” ones to “Planned”.</li>
    <li>Below you see how many activities and notes will be copied before creating it.</li>
    <li>The current file is <b>not modified</b> (it is only released if you had it taken). The new one is saved wherever you choose, opened, and taken by you so you can keep editing. Activities keep their number (#ID), so it is easy to follow them from one sprint to the next. The new file’s log starts with an entry saying where it came from.</li>
  </ul>

  <h2 id="man-26">How the metrics are calculated</h2>
  <ul>
    <li><b>Progress</b>, <b>% completion</b>, <b>pace</b> against the goal and <b>estimated hours</b> only consider the <b class="es-azul">Planned</b>, <b class="es-amar">In progress</b> and <b class="es-verde">Done</b> activities.</li>
    <li><b class="es-gris">Backlog</b> ones do not count because they have no plan yet, and <b class="es-rojo">Cancelled</b> ones do not count because they will no longer be done. Both are still shown in the lists and in the report, with their own count.</li>
    <li>Alerts (overdue, without owner, without date, etc.) do consider Backlog ones, so they do not get lost from sight.</li>
  </ul>

  <h2 id="man-27">Multiple selection</h2>
  <p>With the file taken you can change or delete several activities at once.</p>
  <ul>
    <li>Each activity has a checkbox in the <b>List</b>, the <b>Timeline</b>, the <b>Board</b> and <b>My activities</b>. Tick the ones you want.</li>
    <li><b>Shift + click</b> on another checkbox selects all the ones between the two.</li>
    <li>The checkbox in a <b>group title</b> (business, lane or section) selects the whole group, even if it is collapsed. In the list, the header checkbox selects all the ones visible with the current filters.</li>
    <li>When you select, a bar with three parts appears at the bottom. On the left, ✕ to clear the selection, how many you have and <b>All (n)</b> to extend it to everything visible in the view.</li>
    <li>In the middle, menus that open upward and apply the change with one click (a check mark shows the value they already share):
      <ul>
        <li><b>Status</b>, <b>Priority</b> and <b>Size</b>.</li>
        <li><b>Owner</b> and <b>Business</b>: choose one from the list, or type to search (<kbd>Enter</kbd> takes the first match). For a new one, type it and press <b>Use</b> (or <kbd>Enter</kbd> if nothing matches). For owner you can also leave them with none.</li>
        <li><b>Dates</b>: shift start and end by several days (negative to bring forward), set a start or end date for all of them, or remove the dates.</li>
        <li><b>Labels</b>: add or remove labels.</li>
      </ul></li>
    <li>On the right, the <b>star</b> adds them to your favorites (or removes them, if they already were) and the <b>trash can</b> deletes them: it asks for confirmation and shows which ones. If you make a mistake, use Undo or More → Backups.</li>
    <li>On narrow screens the menus show only their icon.</li>
    <li>The selection is kept while you apply several changes; clear it with {{ico:x:13}} or <kbd>Esc</kbd>. It is cleared when the file is released.</li>
    <li>Each change goes into the activity log, one entry per activity.</li>
  </ul>

  <h2 id="man-28">MDexa versions</h2>
  <p>This is <b>version {{ver}}</b>, shown next to the name in the header. You can always see it at the bottom of the <b>More</b> menu.</p>
  <ul>
    <li>When saving, MDexa writes its version into the file: <code>- Versión de MDexa: 18 (v{{ver}})</code>. The first number is the <b>compatibility</b> number: it only goes up when what is stored in the file changes, so an improvement that does not touch the format (like the progress chart) does not force anyone to update.</li>
    <li>If you open a file with a compatibility number <b>newer</b> than your MDexa’s, you will see a yellow notice and you will be in <b>read-only</b> mode: you will not be able to take the file, comment, restore backups or create a sprint. This way an old version never erases notes, log or other information it does not know. Ask the team for the latest version of the app.</li>
    <li>The check is also done right before each save: if, while you were editing, someone saved the file with a newer version, MDexa stops writing and tells you.</li>
    <li>Files from <b>earlier versions</b> open without problems and are updated when saved.</li>
    <li>If you add a section of your own by hand to the .md (for example <code>## Acuerdos</code>), MDexa keeps it as is when saving.</li>
    <li><b>When distributing a new version</b>, share it with the whole team. Versions earlier than 14 do not know this check and could erase notes, log or the version line if they keep being used.</li>
  </ul>

  <h2 id="man-29">Cumulative progress chart</h2>
  <p>On the goal card, <b>{{ico:grafica:14}} Show progress chart</b> shows how the finished activities are doing against what would be expected to meet the goal. The browser remembers whether you left it open.</p>
  <ul>
    <li><b class="es-verde">Done</b> (green line): the cumulative total of finished activities, day by day, according to the date each one was marked as Done.</li>
    <li><b class="es-azul">Ideal</b> (blue line): steady progress from zero at the start of the goal to the total at the end of the goal.</li>
    <li>If the green line is <b>above</b> the blue one, you are ahead; if it is <b>below</b>, behind. Above the chart it says by how much.</li>
    <li>The <b>dotted line</b> is the projection at your current pace, with the estimated date when everything would be finished and how many days before or after the goal that would be.</li>
    <li>The red line is <b>today</b> and the horizontal gray line is the <b>scope</b> (the total to finish).</li>
    <li>Switch between <b>Activities</b> (each counts 1) and <b>Hours</b> (each counts according to its size: XS 1 h … XL 40 h).</li>
    <li>Hover over the chart to see, for each day, how many were done, how many would be ideal and the difference. <b>View as table</b> shows the same per week.</li>
    <li>Like the other metrics, only <b>Planned, In progress and Done</b> activities count.</li>
    <li>The <b>Report</b> includes the chart and the weekly table.</li>
  </ul>

  <h2 id="man-30">Import and export (Excel / CSV)</h2>
  <h3>Import</h3>
  <ol>
    <li>Open the .md file where you want to load the activities and go to <b>{{ico:puntos:14}} More → {{ico:subir:14}} Import from Excel or CSV</b>.</li>
    <li>Choose a <code>.csv</code> file (in Excel: File → Save as → <i>CSV UTF-8</i>) <b>or</b> select the cells in Excel, copy them (<kbd>Ctrl</kbd>+<kbd>C</kbd>) and paste them into the box. Include the header row.</li>
    <li>MDexa recognizes the columns by their name (Negocio, Actividad/Tarea, Tamaño, Responsable/Encargado, Inicio, Fin/Vencimiento, Estado/Estatus, Terminada, ID; the Spanish names). Check and correct which field each column goes to; the ones you do not need, leave as “do not import”.</li>
    <li>If some row has no business, you can specify one for all of them.</li>
    <li>Check the preview: each row says whether it will be added, updated or skipped, and why. Rows without a business or without an activity are skipped.</li>
    <li>Press <b>Import</b>. If you did not have the file taken, it is taken in order to save. Everything goes into the activity log and a backup is saved first.</li>
  </ol>
  <ul>
    <li><b>Add as new</b> creates all the rows as new activities. <b>Update by ID</b> changes the activities whose ID matches (useful after exporting, editing in Excel and importing again) and adds the rest.</li>
    <li>Accepted <b>dates</b>: <code>2026-11-05</code>, <code>05/11/2026</code> (day/month/year), <code>5-11-26</code>, <code>5 nov 2026</code> or the Excel date number.</li>
    <li><b>Statuses</b>: MDexa’s own, or equivalents such as Pendiente, Nuevo, En curso, Hecho, Finalizado, Done… Unrecognized ones end up in Backlog. <b>Sizes</b>: XS, S, M, L or XL.</li>
    <li><b>Download template</b> gives an example .csv with the columns ready to fill in.</li>
  </ul>
  <h3>Export</h3>
  <ul>
    <li><b>More → {{ico:descargar:14}} Export to CSV</b> downloads all the activities or only those visible with the current filters, with their ID, business, activity, size, owner, dates, status, finish date, whether it is overdue and how many notes it has (optionally, also the text of the notes).</li>
    <li>The file opens directly in Excel with accents and dates correct.</li>
  </ul>
  <h2 id="man-31">Priority and labels</h2>
  <p><b>Priority</b>: each activity can be {{pri:Alta}}, {{pri:Media}}, {{pri:Baja}} or have no priority.</p>
  <ul>
    <li>Change it in the <b>Priority</b> column of the table, in the activity window or for several at once with multiple selection.</li>
    <li>Click the <b>Priority</b> column title to sort: High first, then Medium, Low and, at the end, those without one.</li>
    <li>Filter with the <b>All priorities</b> combo (you can tick several). The icon also appears on the board, the timeline and the calendar.</li>
  </ul>
  <p><b>Labels</b>: small colored tags to the right of the activity, for example <span class="etq etq-rojo">urgente</span> <span class="etq etq-azul">cliente</span> <span class="etq etq-verde">finanzas</span>. An activity can have several and the whole team sees them.</p>
  <ul>
    <li>With the file taken, hover over an activity and use the {{ico:etiqueta:13}} button. Type to search for an existing one or to create a new one (Enter), and tick or untick the ones you want.</li>
    <li>The colored dot next to each label changes its color for everyone; the color is stored in the file.</li>
    <li>In the activity window, type the label and press Enter or comma; <kbd>Backspace</kbd> removes the last one.</li>
    <li>For several activities at once, select them and use <b>Labels</b> in the bar at the bottom.</li>
    <li><b>Click any label</b> to filter by it (another click removes the filter). You can also use the <b>All labels</b> combo, which includes <i>No label</i>.</li>
    <li>When importing from Excel the <i>Prioridad</i> and <i>Etiquetas</i> columns (comma-separated) are recognized, and both are included when exporting.</li>
  </ul>
  <h2 id="man-32">Images</h2>
  <p>Each activity can have images: screenshots, photos, diagrams… They are stored as files in a folder next to the .md, and the .md only carries the link.</p>
  <ul>
    <li>Hover over an activity and use the {{ico:imagen:13}} button (or <b>Images</b> in the activity window). There you can <b>choose</b> images, <b>drag</b> them or <b>paste a screenshot with Ctrl+V</b>.</li>
    <li>The first time, the browser asks for access to the <b>folder where the .md is</b>. Choose that same folder. It is remembered in your browser; if it asks again, a click on <b>Grant folder access</b> is enough.</li>
    <li>Images are stored in a subfolder named after the file, for example <code>actividades-imagenes/</code>. If you share the .md by email or copy it elsewhere, <b>copy that folder too</b>.</li>
    <li>Like notes, you can add them without taking the file if nobody is editing it.</li>
    <li>Click an image to see it large; with the arrows you move to the next one. The trash button removes it from the activity and deletes the file.</li>
    <li>In the .md they are in the <code>## Imágenes</code> section as normal Markdown links (<code>![name](actividades-imagenes/archivo.png)</code>), so they also show in Obsidian, VS Code or GitHub.</li>
    <li>It works in the desktop app and in Chrome or Edge. In other browsers images cannot be viewed or added.</li>
    <li>The new sprint does not copy images, and when an activity is deleted its files stay in the folder in case you recover it from a backup.</li>
  </ul>
  <h2 id="man-33">Light and dark mode</h2>
  <p>The {{ico:auto:14}} button next to <b>Manual</b> changes the theme with each click:</p>
  <ul>
    <li>{{ico:auto:14}} <b>Automatic</b> (the default): uses the same theme as your system and changes by itself if your computer switches to dark mode at night.</li>
    <li>{{ico:sol:14}} <b>Light</b>: always light.</li>
    <li>{{ico:luna:14}} <b>Dark</b>: always dark.</li>
    <li>Your choice is stored in this browser and does not change what others see. The printed report and manual always come out in light.</li>
  </ul>
  <h2 id="man-34">Dependencies</h2>
  <p>They indicate that an activity cannot start until another one finishes, for example “#12 depends on #9”.</p>
  <ul>
    <li>In the activity window, in <b>Depends on</b>, type the number (<code>#9</code>) or part of the name and press Enter. It can depend on several. Below you also see which activities depend on it.</li>
    <li>In the list and on the board a mark with the number appears: <span class="dep bloq">{{ico:candado:11}}#9</span> in red if that activity is not finished yet (it is <b>blocked</b>), <span class="dep ok">{{ico:check:11}}#9</span> in green if it is already finished. Clicking the mark takes you to that activity.</li>
    <li>If you try to move a blocked activity to <b>In progress</b> or <b>Done</b> (in the table, the board, My activities, the window or multiple selection), MDexa warns you and lets you continue if you decide so.</li>
    <li>You can also create them on the <b>timeline</b> with the file taken: hover over a bar and drag the <b>blue dot</b> that appears at its right end to the activity that depends on it. The target row is marked in blue (or in red if it cannot be done, for example because it would form a loop). Click an arrow to remove that dependency.</li>
    <li>On the <b>timeline</b> an arrow is drawn from the end of a bar to the start of the one that depends on it: gray if pending, green if already finished and <span class="es-rojo">dotted red</span> if the activity starts before the previous one ends. Blocked ones carry a padlock next to the name.</li>
    <li>The status filter includes <b>Blocked</b>, and the project alerts count the blocked ones and those that start before their predecessor ends.</li>
    <li>Loops are not allowed (#9 depending on #12 and #12 on #9). A <b>Cancelled</b> activity no longer blocks anyone. If you delete an activity, it disappears from the other activities’ dependencies.</li>
    <li>When importing from Excel, the <i>Depende de</i> column uses the numbers from the ID column of the same file; new rows are renumbered and dependencies adjust themselves.</li>
  </ul>
  <h2 id="man-35">Subtasks</h2>
  <p>An activity can have a list of steps (checklist). Its progress is shown as <span class="sub-chip">{{ico:checklist:13}}<span>3/5</span><span class="sub-bar"><i style="width:60%"></i></span></span> in the list, the board, My activities and the timeline.</p>
  <ul>
    <li>Hover over the activity and use the {{ico:checklist:13}} button, or click its progress. Type a subtask and press Enter; if you paste several lines, one subtask is added per line.</li>
    <li>Tick the checkbox when it is done. Click the text to edit it and × to remove it.</li>
    <li>Like notes, you can tick subtasks <b>without taking the file</b> if nobody is editing it.</li>
    <li>When all of them are done, the <b>All done: mark as Done</b> button appears.</li>
    <li>They can also be edited in the activity window, in the <b>Subtasks</b> section.</li>
    <li>In the .md they are stored as a Markdown checklist in the <code>## Subtareas</code> section: <code>- #3 [x] Cotizar sillas</code>. Progress goes into the activity log (for example, <i>Subtasks: 2/5 → 3/5</i>), and the new sprint copies them as they are.</li>
  </ul>
  <h2 id="man-36">Undo</h2>
  <ul>
    <li>With the file taken, <kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes the last change and <kbd>Ctrl</kbd>+<kbd>Y</kbd> redoes it. There are also the {{ico:deshacer:14}} {{ico:rehacer:14}} buttons next to <b>Release file</b>; when you hover over them they say what they will undo.</li>
    <li>It remembers the last 50 changes to activities, the goal and the label colors: creating, editing, deleting, moving bars, renaming businesses or labels, changes to several at once…</li>
    <li>What is undone is saved to the file immediately and goes into the activity log as one more change.</li>
    <li>The undo history is cleared when you release the file or reload the page. To go back further use <b>More → Backups</b>.</li>
    <li>Inside a text field, <kbd>Ctrl</kbd>+<kbd>Z</kbd> undoes what you type, as usual. Notes and images are not undone this way; they are deleted from their window.</li>
  </ul>
  <h2 id="man-37">Columns and businesses</h2>
  <ul>
    <li><b>Columns:</b> in the list view, the {{ico:columnas:14}} <b>Columns</b> button (icon only, next to the search box) shows or hides Priority, Size, Owner, Start, End, Status and Business. It is just for you and is remembered in your browser.</li>
    <li><b>Managing businesses:</b> with the file taken, go to <b>More → Manage businesses</b>, use {{ico:lapiz:13}} in the business panel, or hover over a business header (list, board or timeline) and use {{ico:lapiz:13}}. The window lists every business with its activities and overdue count. Type a <b>new name</b> and press Enter to rename it in all its activities; if another business already has that name you are asked to confirm and they are merged. The <b>color dot</b> picks a color for the business, or <b>∅ No color</b>.</li>
    <li><b>Business color:</b> with a color, the business stands out in the <b>List</b> (its tag, a stripe on the row and the group header line painted) and in the other views: the <b>Board</b> lanes and cards, the <b>Timeline</b>, the <b>Calendar</b> (the business abbreviation), <b>Workload</b>, the business panel and the business filter. The color is stored in the file (the <code>## Colores de negocios</code> section), so the whole team sees it, it follows the business when renamed and it can be undone with Ctrl+Z.</li>
  </ul>
  <h2 id="man-38">Weekly report</h2>
  <ul>
    <li>In <b>More → Weekly report</b> (or in the Report window) you get a short summary designed to be sent by email: project progress, what was <b>finished</b> during the week, what is <b>behind</b> (with days late), what is <b>blocked</b>, what is <b>in progress</b> and <b>what is coming</b> the following week.</li>
    <li>Choose <b>This week</b> or <b>Last week</b>. The week runs from Monday to Sunday.</li>
    <li><b>Copy for email</b> copies it with formatting; paste it with <kbd>Ctrl</kbd>+<kbd>V</kbd> in Outlook or Gmail. <b>Open in email</b> opens a new email with the text (if it is too long it is trimmed; in that case use Copy).</li>
  </ul>
  <h2 id="man-39">Manage labels</h2>
  <ul>
    <li>In <b>More → Manage labels</b> (or from the small labels window) you see all the labels and in how many activities each one is used.</li>
    <li>Type a new name and press Enter to <b>rename it</b> in all the activities. If the name already exists, they are <b>merged</b> into one.</li>
    <li>The colored dot changes its <b>color</b>, and {{ico:basura:13}} <b>removes it from all</b> the activities.</li>
    <li>You need the file taken. Everything can be undone with <kbd>Ctrl</kbd>+<kbd>Z</kbd>.</li>
  </ul>
  <h2 id="man-40">Mentions</h2>
  <ul>
    <li>In a note type <b>@</b> and the list of people appears (owners and those who have already written in the file). Choose with the arrow keys and Enter, or with a click. For example: <span class="mencion">@Luis Méndez</span> has the quote arrived yet?</li>
    <li>You can also type just the first name, like <i>@Luis</i>, if there is no other person with that name.</li>
    <li>The mentioned person sees it in <b>What’s new</b>, at the very top, as <b>You were mentioned in #12</b>. The What’s new button shows an <b>@</b>, and if they have MDexa open they are notified instantly.</li>
    <li>In notes, mentions are highlighted; those meant for you, in solid blue.</li>
    <li>For this to work, everyone must enter their name exactly as it appears in the file (above, next to the file name, in <i>change</i>).</li>
  </ul>
  <h2 id="man-41">Recurring activities</h2>
  <p>For what is always done: the report every Monday, the close of each month…</p>
  <ul>
    <li>In the activity window choose <b>Repeats</b>: every business day, every week, every 2 weeks, every month or every 3 months. The day is taken from the end date: if it is due on a Monday, it will be <b>every Monday</b>; if it is due on the 5th, it will be <b>every month, on day 5</b>.</li>
    <li>When you mark it as <b>Done</b> (in the table, the board, My activities, the window or with subtasks), the next one is created by itself as <b>Planned</b>, with the dates shifted, the same business, owner, priority and labels, and the subtasks unchecked.</li>
    <li>If you finished it late, the next one lands on the next date that has not passed yet, so overdue ones do not pile up.</li>
    <li>The <span class="rep-chip">{{ico:repetir:12}}Every Monday</span> mark moves to the new one; the finished one no longer repeats, so reopening it and finishing it again does not create duplicates.</li>
    <li>To make it stop repeating, choose <b>Does not repeat</b> on the pending activity. The status filter includes <b>Recurring</b>.</li>
  </ul>
  <h2 id="man-42">Presentation mode</h2>
  <p>For projecting in the weekly meeting: full screen, large type and no editing buttons.</p>
  <ul>
    <li>Use the {{ico:presentar:14}} <b>Present</b> button (icon only, next to the search box), or the <kbd>P</kbd> key.</li>
    <li>At the top a bar remains with the project, the date, progress, pace and overdue items, and buttons to switch between List, Timeline, Board and Calendar (also with <kbd>1</kbd> to <kbd>4</kbd>).</li>
    <li>With <kbd>←</kbd> and <kbd>→</kbd> (or the ‹ › buttons) you move from one business to another to review them one by one; when you leave, your filters come back.</li>
    <li><b>A−</b> and <b>A+</b> (or <kbd>−</kbd> and <kbd>+</kbd>) adjust the size; it is remembered for next time.</li>
    <li>The filters you had are kept. The view keeps updating by itself if someone changes something.</li>
    <li><kbd>Esc</kbd> or <b>Exit</b> returns to the normal view.</li>
  </ul>
  <h2 id="man-43">Workload by person</h2>
  <ul>
    <li>The {{ico:carga:14}} <b>Workload</b> view (key <kbd>6</kbd>) shows a table with each owner and their estimated hours per week, to see who is overloaded.</li>
    <li>The hours come from the size (XS 1 h, S 4 h, M 8 h, L 16 h, XL 40 h) and are spread over the working days between the start and the end. What has already passed does not count: if a 2-day activity started yesterday, only today onward counts.</li>
    <li>Colors depend on <b>capacity</b> (40 h per week; it can be changed above): light green, green, amber when full and <b>red when it exceeds capacity</b>. The overloaded person is marked with how many weeks.</li>
    <li>Separate columns for <b>Overdue</b> (should have finished before this week), <b>Later</b> and <b>No date</b>. Activities without a size are counted but add no hours.</li>
    <li>Click a cell to see which activities they are; click one of them to go to the list.</li>
    <li>It only counts open activities and respects the filters (for example, a business).</li>
  </ul>
  <h2 id="man-44">Export to calendar</h2>
  <ul>
    <li><b>More → Export to calendar (.ics)</b> generates a file with the end dates as all-day events. Open it with a double click and Outlook adds them (it also works with Google Calendar and Apple).</li>
    <li>Choose <b>only yours</b>, those visible with the filters or all of them, and whether to include finished ones. Optionally, a reminder the afternoon before.</li>
    <li>Each event carries the activity’s number and name and, in the description, business, status, owner, priority, labels and subtasks.</li>
    <li>If you import it again, Outlook updates the events it already had. Activities without an end date are not included. Recurring ones go with their next date.</li>
  </ul>
  <h2 id="man-45">Milestones and phases</h2>
  <p>A <b>milestone</b> is a deliverable with a name, date and description, for one or several businesses; for example “Design approved”. The activities it includes form its <b>phase</b>. Each activity belongs to at most one milestone.</p>
  <ul>
    <li>With the file taken press <b>New milestone</b> (in <b>Upcoming milestones</b>, below the goal): type the name, the date and, if you want, the description; then tick the <b>businesses</b>.</li>
    <li>Activities are included <b>automatically</b>: those of those businesses that are still open, finish on the milestone date or earlier and are not in another one. Untick the exceptions, use a business’s checkbox or <b>All · None</b>. An activity that is already in another milestone is moved if you tick it.</li>
    <li>The selection is saved: if an activity falls behind it stays in the milestone, and the milestone shows as <b>At risk</b>.</li>
    <li>The <b>Milestones</b> button (above) shows all of them with their progress and status, to edit or delete them (their activities are kept). If there are activities that fit and are not included, <b>Include</b> appears.</li>
    <li>When there are milestones you can <b>filter</b> by milestone and <b>group by milestone</b>; on the Board, dropping a card in another lane changes its milestone.</li>
    <li>If an activity changes to a business the milestone does not include, it leaves it and you are notified. When you rename a business, the milestones change with it.</li>
    <li>Milestones are shown as <b>diamonds</b> on the <b>Timeline</b> (at the top, with a dotted line) and on the <b>Calendar</b>. With the file taken, <b>drag them</b> to change their date (their activities are kept) or click to edit them. The color shows the status.</li>
    <li>Below the project goal the <b>Upcoming milestones</b> appear with their progress. The business and milestone filters also apply to the diamonds.</li>
    <li>The <b>report</b> and the <b>weekly report</b> include the milestones and warn about overdue or at-risk ones. <b>Export to CSV</b> adds the Milestone column; when <b>importing</b>, that column assigns an existing milestone (an empty cell does not remove it). In the <b>.ics calendar</b> they are exported as events (<b>Include milestones</b> option).</li>
    <li>Each milestone can have its own <b>color</b>, which shows on the Timeline, the Calendar, the goal card, the filter and when grouping. With <b>By status</b> the color shows how it is going; with its own color, overdue and at-risk ones also carry a red or yellow border.</li>
    <li><b>Order:</b> in the milestone window tick in <b>Depends on</b> the milestones that must be met first (loops are not allowed). If one of them is overdue or scheduled later, the milestone shows as <b>At risk</b>.</li>
    <li><b>Date history:</b> every time the date is changed (in the window or by dragging) who and when is recorded. You can see how many times it was moved and how many days it is past the original date; consecutive adjustments by the same person count as one. The history starts from this version.</li>
    <li><b>My activities</b> shows <b>My milestones</b> at the top: the pending ones the chosen person contributes to, what is left for them and how each one is going.</li>
    <li>Statuses: <b>Done</b> (all its activities finished, or you set the done date), <b>Overdue</b> (the date passed), <b>At risk</b> (some activity ends after the date) and <b>On track</b>. Progress is calculated with hours according to size; cancelled ones do not count.</li>
    <li>A file with milestones is saved with format 19: versions earlier than 1.35.0 open it read-only.</li>
    <li>The next repetition of a recurring activity is not included automatically.</li>
  </ul>
  <h2 id="man-46">Customize name and image</h2>
  <ul>
    <li>Put next to the app a <code>mdexa-config.js</code> file with your name, and your image named <code>logo.png</code>. When you reload they show in the header; the name also in the tab, the reports and this manual.</li>
    <li>The file contains only this: <code>window.MDEXA_CONFIG = { nombre: 'My Company' };</code></li>
    <li>In the web version they go next to <code>index.html</code>. In the desktop app, in the folder of the <code>.md</code> file, so the whole team sees the same thing.</li>
    <li>Both are optional: without the first, the original name is shown and without the image, the MDexa icon. The <code>.md</code> format does not change.</li>
  </ul>

  <h2 id="man-47">Team notices</h2>
  <p><b>Notices</b> are global notes of the file: what the whole team should know and that does not belong to an activity. They are opened with the {{ico:aviso:14}} <b>Notices</b> button in the top bar.</p>
  <ul>
    <li>Each notice has a free <b>category</b> (for example <i>Vacations</i> or <i>On-call</i>), the text, and optional <b>From</b> and <b>Until</b> dates. Categories are not managed: they are born when typed and disappear when they run out of notices.</li>
    <li>Type <b>@Name</b> to mention someone (for example, who covers the on-call shift): it appears in <b>What’s new</b> and in the button’s counter.</li>
    <li>Tick the checkbox when it is <b>done</b>. If its “until” date passes, it moves by itself to <b>expired</b>. Done and expired ones are seen with <b>Show done and expired</b>.</li>
    <li>It can be added, edited, ticked and deleted <b>without taking the file</b>, while nobody else is editing it. Every change goes into the activity log.</li>
    <li>When creating a <b>New sprint</b> you can copy the notices that are still current.</li>
  </ul>

  <h2 id="man-48">Language</h2>
  <p>The interface is available in <b>Spanish</b> and <b>English</b>.</p>
  <ul>
    <li>Choose it with the <b>ES</b> / <b>EN</b> button in the header: each click switches to the other language and everything on screen (including this manual) changes right away.</li>
    <li>The first time, the app uses your team’s language (the browser or system language); if it is neither Spanish nor English, it uses Spanish.</li>
    <li>Your choice is remembered in this browser and does not change what others see.</li>
    <li>The <code>.md</code> file does not change: statuses, headers and keys are always saved in Spanish, so a team can work on the same file with each person in a different language.</li>
  </ul>
  <h2 id="man-49">Portfolio</h2>
  <p>The <b>Portfolio</b> gathers several projects (each one is a <code>.md</code> file) so you can see them at once, without opening them one by one, and <b>edit their activities from here</b>.</p>
  <ul>
    <li>Open it with the {{ico:portafolio:16}} <b>Portfolio</b> button in the header; the same button (or <b>Back to the project</b>) takes you back to the project you had open.</li>
    <li><b>Add files</b> lets you pick one or several <code>.md</code> files; <b>Add folder</b> takes every <code>.md</code> in a folder (new ones that appear are picked up automatically). They can be in different folders or on a shared path.</li>
    <li>The set of projects is <b>per computer</b> (it is not saved in the files and others do not see it). You can have several portfolios: choose, create, rename or delete one from the Portfolio bar. Deleting it only removes the list.</li>
    <li>The <b>Summary</b> tab shows one card per project: goal dates, time and progress, pace, overdue, blocked, next milestones, who is editing it and current notices. Totals are at the top; sort by delay, name or progress.</li>
    <li>The other tabs are the usual six views (List, Timeline, Board, Calendar, My activities and Workload) with the activities of all projects; businesses appear as <b>Project › Business</b>. Filters are remembered per portfolio.</li>
    <li>If the browser asks you to confirm permission, or a file can no longer be found, the card tells you; use <b>Reconfirm permission</b> or <b>Remove from portfolio</b> (removing a folder removes all its projects; files are never deleted).</li>
    <li><b>Switching project or portfolio</b>: click the <b>title name</b> in the header (it has a ▾ arrow) or press <kbd>Ctrl</kbd>+<kbd>K</kbd> to open a tree with your portfolios and, under each one, its projects (including those in its folders). Clicking a portfolio opens its Summary; clicking a project opens it in the normal view; <b>Recent</b> lists the files you opened that are not in any portfolio. Each project shows whether it is free, you have it, or someone else is editing it; if a portfolio is missing a permission or a source cannot be found, it says so. With the keyboard: <kbd>↑</kbd> <kbd>↓</kbd> to move, <kbd>←</kbd> <kbd>→</kbd> to collapse and expand, <kbd>Enter</kbd> to choose and <kbd>Esc</kbd> to close. At the bottom are <b>New portfolio…</b> and <b>Open .md…</b>. In the floating button, the <b>Project</b> button opens the same tree. Without Chrome or Edge only the open file and the recent ones appear.</li>
    <li>When you open a project from a portfolio, the header shows <b>Portfolio › Project</b>: click the portfolio name to go back to its Summary. The breadcrumb disappears if you open a file that is not in that portfolio.</li>
    <li><b>Open project</b> closes the Portfolio and opens that file in the normal view.</li>
    <li><b>Editing from the Portfolio</b>: make the change where you see it (in the List, Board, Timeline, Calendar or with multiple selection) and it is saved in <i>its</i> project’s file. Each project keeps its own lock: <b>it is taken by itself on your first change</b> in it and released by itself after <b>5 minutes without changes from you</b> (you are told); if you change something again, it is taken again. You can have several projects taken at once. Each Summary card says whether the project is free, taken by you, taken by someone else or without write permission, and has <b>Take</b> and <b>Release</b> buttons; the top bar counts how many you have taken and offers <b>Release all</b>. Closing the Portfolio releases them all.</li>
    <li>The forms for one activity (edit, duplicate, notes, subtasks, labels, history) open on its project, just like in the normal view. <b>New</b> first asks which project it goes to (those someone else is editing cannot be chosen).</li>
    <li>With multiple selection you can change activities from several projects at once: each file is saved separately and, if one cannot be (someone else is editing it, permission is missing), the notice says <i>Changed N of M</i> and why; what was changed is not reverted by itself.</li>
    <li><b>Project label and color</b>: every project has its <b>own color</b> (by default chosen automatically from its name; you can change it with the color circle on its Summary card, which offers the fixed palette of 10 colors and <b>Automatic</b>. The choice is saved only on this computer, with the list of portfolios: it does not change the project file and is erased when the project is removed from the portfolio. It looks the same in all views, reports, selector and .zip) and its activities carry a label with that color in all views: List, Board, Timeline (row and bar edge), Calendar, My activities and Workload. The same color is used on the Summary cards, in the title selector, in the business panel and in the reports. The business is shown without repeating “Project ›”.</li>
    <li><b>Group by project</b>: when you open a Portfolio the activities come <b>grouped by project</b> (and, inside each one, by business) in the List, Board and Timeline; the headers fold and show the color, the name, how many activities there are and the progress. You can group by business, owner, etc. again from “Group by”: it is remembered per portfolio. In the <b>Calendar</b> the events carry the project color and a project legend that, when clicked, hides or shows that project. In <b>Workload</b>, under each person you see how many open activities they have in each project. In <b>My activities</b>, the summary counts your open (and overdue) activities per project and each urgency section is split into one block per project, in its color, with the business inside each card.</li>
    <li><b>Move to another project</b>: in the activity window (<b>Move to project…</b> button) or in the multiple-selection bar. Choose the destination project and confirm. <i>Both</i> projects are taken; if someone else is editing one, nothing happens. The destination is written first (the activity gets a new number, with its labels, subtasks and notes) and then it is deleted from the origin; each file leaves a note in its log. They <b>do not keep their dependencies or milestone</b> (those belong to the origin project) and those with <b>images</b> are not moved. If the second write fails, they stay in both projects and you are told. It can be undone with <kbd>Ctrl</kbd>+<kbd>Z</kbd> as a single step while you have both projects taken.</li>
    <li><b>Undo</b> (<kbd>Ctrl</kbd>+<kbd>Z</kbd>) and <b>Redo</b> use a single history, in order: it undoes your last change whichever project it was in. If that project was already released, you are told instead of writing without a lock.</li>
    <li><b>Notes</b> and <b>subtasks</b> are written without taking the project, as in the normal view, while nobody else is editing it.</li>
    <li>The header’s <b>What’s new</b> bell and <b>Notices</b> badge add up those of all projects. What’s new compares each project against <i>your last visit to that file</i> (the same one you use when opening it on its own; what you mark as seen here counts there and the other way round). Notices are shown grouped by project; when you create one you choose the project, and marking, editing or deleting is written in that project’s file without taking it.</li>
    <li>The <b>Activity log</b> gathers the movements of all projects (you can filter by project), and the <b>Report</b> and <b>Weekly report</b> cover all projects together, under the portfolio’s name: the <b>overall summary</b> comes first, then <b>one block per project</b> (in its color) with progress, overdue, blocked, milestones and next steps; they are viewed, printed and downloaded as usual (.html and .md). With <b>One file per project (.zip)</b>, in the Report and in the Weekly report, a single .zip is downloaded with the overall summary, one .md and one .html per project (in its color) and an <code>indice.md</code>; file names come from the project name (no accents or odd characters, with an order number), not from the language. They are read-only.</li>
    <li><b>Sharing a portfolio</b>: <b>Export portfolio</b> (button on the portfolio bar or the <b>More</b> menu) downloads a small file <code>name.mdexa-portafolio.json</code> with the portfolio’s name, each source’s type (file or folder) and name, and each project’s chosen color. It <b>carries no projects, permissions or paths</b> (permissions and paths belong to each computer). In the desktop version you can tick <i>Include the full path of each source as a hint</i>: it helps when everyone uses the same path (a network drive), but whoever receives it will see those paths. With <b>Import portfolio</b> (portfolio bar, <b>More</b> menu or the header selector) you choose that file: it is checked strictly (version, types, sizes) and, if something is not valid, you are told why. If you already have a portfolio with that name, a new one is created with another name (or you replace it only if you choose so and confirm). The sources are left <b>to reconnect</b>: on each card press <i>Choose file…</i> or <i>Choose folder…</i> and pick the matching one on your computer (it must have the same name; on desktop the dialog opens at the hint path). The chosen colors are kept.</li>
    <li><b>Editing a project’s goal</b>: the <b>Edit goal</b> button on each Summary card opens the form for that project’s name and goal (start and end); it is taken only when saving. If someone else is editing it you are told and what you typed is not lost. When the name changes, the chosen color is kept and the name updates on the cards, the selector and the reports. It can be undone.</li>
    <li><b>New project</b> (portfolio bar or <b>More</b> menu): asks for the name and goal and creates a new <code>.md</code> file in the portfolio folder (if there are several you choose; if there is none, the save dialog lets you choose where) and adds it to the portfolio. The file name comes from the project name (no accents or odd characters). It never overwrites an existing file: you are told. The new file is left free; you do not take it.</li>
    <li><b>Summary alerts</b>: a collapsible panel (hidden when there is nothing to report) lists what needs attention: <b>late</b> projects (red pace), people <b>overloaded across projects</b>, overdue or at-risk <b>milestones</b>, overdue activities <b>without an owner</b> and activities <b>blocked</b> by a dependency. Each alert is one click: it takes you to the milestones, to that person's Workload or to the List filtered by the project. The most serious come first.</li>\n    <li><b>Overload across projects</b>: in the portfolio <b>Workload</b> view, a person is <b>over-allocated across projects</b> when in a week the total hours (the same Workload calculation) exceed their capacity and <b>two or more projects</b> contribute hours. Capacity is the Workload one (40 h per week unless you changed it) and the next 4 weeks are checked. The row is marked and broken down by project in its color, for example \"Marta: 3 in Alfa + 4 in Beta, week of Dec 7\". Activities without an owner do not count.</li>\n    <li><b>Backups and copy of a project</b>: each card has <b>Backups</b> (the same ones the file has in the normal view; restoring takes it automatically and is refused if someone else is editing it), <b>Download .md copy</b> (without the lock) and <b>New sprint</b> (you pick the project, the normal sprint dialog opens, and the new file is created next to the original and added to the portfolio after confirmation). They are also in the <b>More</b> menu.</li>\n    <li><b>Portfolio progress</b>: a collapsible panel with the progress chart against the goal, <b>combined</b> and <b>per project</b>; each per-project block of the Report includes it too.</li>\n    <li><b>Present</b> works in the Portfolio. The <b>Summary</b> is one more screen of the presentation; there the project switch (‹ ›) is disabled, with a hint explaining it. In combined views ‹ › cycles through the projects. What does not apply to a portfolio (editing, selection) stays hidden.</li>\n    <li><b>Archive a project</b>: the <b>Archive</b> button on a Summary card hides that project from the Summary, the combined views, alerts, reports, the <code>.zip</code> and the selector, <b>without removing it from the portfolio</b> or touching its file. It is saved only on this computer, next to the chosen color (by file, not by name; nothing in the <code>.md</code>). At the end of the Summary the collapsible <b>Archived (n)</b> section shows a compact card per project (name, final progress, <b>Unarchive</b> and <b>Open project</b>); when unarchived it comes back with its color and everything it had. The <b>Show archived</b> switch mixes them with the others (for example for a report); they then carry the “Archived” seal and are not edited or locked from the Portfolio. A project you have taken must be released before archiving it. If all of them are archived, the Summary says so and offers to show them. When a portfolio is exported, what is archived travels (by file name) and importing restores it.</li>\n    <li><b>Executive report</b> (button in the <b>Report</b> or the <b>More</b> menu): a single sheet for management, printable (Letter or A4) and downloadable as <code>.html</code> and <code>.md</code>; the “One file per project” <code>.zip</code> includes it as <code>reporte-ejecutivo.html/.md</code>. It has the status light per project, the overall and per-project progress bar, overdue milestones and those of the next 30 days with their project, risks (overload across projects, overdue without owner, blocked), the people with the heaviest load and a footer with the projects included. <b>Status</b>: <b>red</b> if the pace is behind or a milestone is overdue; <b>amber</b> if the pace is at risk or there are overdue or blocked activities or a milestone at risk; <b>green</b> if none of that. Up to 8 projects are shown (the most serious first) and the rest is summarized as “and N more”; the other lists are capped too. Archived projects do not count unless you tick <b>Include archived</b>. The status carries text and a symbol, not only color, so it also reads in black and white.</li>\n    <li><b>Shared portfolio (without passing files around)</b>: the team can keep ONE living definition, a <code>&lt;name&gt;.mdexa-portafolio.json</code> file stored in the shared folder of the projects; each person only opens it once. <b>Publish</b> (folder button in the Portfolio bar or <b>More</b> → <b>Publish to shared folder…</b>): you choose the shared folder and the definition is written with the sources as paths <b>relative</b> to it (never full paths, never with <code>..</code>, and no people's names). Projects <b>outside</b> that folder cannot be shared: the window names them and lets you choose another folder that contains them or publish without them (they stay in your portfolio, but only you see them). The colors you had are passed on as the team's suggestions. It never overwrites a definition that already exists. <b>Open shared portfolio…</b> (chain button, <b>More</b> menu or project selector): you choose the shared folder (one permission covers everything inside) and the portfolio opens tagged <b>Shared</b>, with no source to reconnect; anything that does not exist yet on your computer shows as “missing” and recovers by itself when it appears. <b>Live</b>: it is re-read with the same 15 s auto-refresh, so whatever the team adds, removes, renames, reorders or recolors shows up with no action. Adding, removing, renaming or <b>suggesting a color to the team</b> (checkbox in the color palette) write to the definition: it is read, merged with whatever someone else changed (by source name: additions from both sides, explicit removals) and saved only if nobody changed it in the meantime; if it changed, it is re-read and merged again. A contradictory change (the same color or name changed two ways) warns and what was already there stays; nothing is lost silently. If you have no write permission, the portfolio can be viewed but not changed, and the notice says so. <b>What travels and what does not</b>: the name, order, sources (relative paths) and suggested colors travel; <b>not</b> your own color (it overrides the team's), what you archived, filters, favorites, your user name or permissions. <b>Unlink</b> leaves it as a portfolio only on your computer with what it had (the team's colors become yours), without touching the definition or the files; Import and Export keep working (importing such a file creates a normal portfolio, with no link). If the definition is not found, there is no permission, or it is damaged or from a newer version, you are told and the last good version stays visible. <code>.mdexa-portafolio.json</code> files are not treated as projects when reading folders. <b>Limits</b>: on network folders or slow-syncing services (OneDrive, Dropbox, Drive) changes can take a while to arrive and a new project can show as “missing” for a few minutes; if the service creates a conflict copy, the main definition is the one that keeps being read; there is no lock: two people saving at the same instant are resolved on re-read (a tiny window remains between checking and writing in which the sync service could keep one of the two). Only Chrome and Edge (or the desktop app) can publish and open.</li>\n    <li>In the <b>More</b> menu: <b>Export to CSV</b> (a <i>Project</i> column first; the rest is the same as each project’s, so each block can be imported back into its project) and <b>Export to calendar (.ics)</b> (each project’s events with the same identifiers as its own .ics, and the project as a category of each event). <b>Import from Excel or CSV</b>, <b>Rename business</b> and <b>Manage labels</b> ask for the project first and work only on that file, which is taken by itself.</li>
    <li><b>Favorites</b> are remembered per project and activity number, the same as each file’s normal view.</li>
    <li><b>Deliberate limits</b>: <b>dependencies between projects do not exist</b> (the “Depends on” column only stores numbers of its own project and the file format does not change): trying to link activities of different projects in the Timeline is rejected with a notice, and the form only offers activities of the same project. The <b>images</b> of each activity are seen and added from the Portfolio just as in the normal view (the activity's image button or the one in its form): each project keeps its own in its <code>&lt;file&gt;-imagenes</code> folder next to its .md, and the entry goes in the <code>## Imágenes</code> section and in the log of that project. They can be seen without taking the project; adding or removing does not need taking it either, but if someone else is editing it you get a notice and nothing is saved. In the browser you have to grant access to the project's folder once (with Portfolio folders it is enough to confirm the write permission). <b>Move to project</b> still rejects activities with images, because their files live in the folder of the source project and are not copied: move the activity without them and add them again in the destination. The <b>milestones</b> of all projects are seen together (Timeline, Calendar, Board by milestone, My activities, reports, .ics and CSV) and are managed from the <b>Milestones</b> button in the header: the window groups them by project (with its color) and, if two projects have a milestone with the same name, shows it as “Name (Project)”. <b>New milestone</b> asks for the project first and opens the usual form with that project's businesses and activities; editing, completing, deleting, changing the color, the order or the date (also by dragging the milestone in the Timeline or Calendar) applies only to the owning project, which is taken by itself at the first change. If someone else is editing it you get a notice and what you typed in the form is kept. It joins the Portfolio's single undo history.</li>
    <li>It is read again by itself every 15 seconds (only what changed) and with <b>Refresh</b>.</li>
  </ul>
</div>
`;
