import joplin from 'api';

/**
 * Get the headers from a note body. This is quick and dirty and will not work for notes with underlined headers.
 * @param noteBody - The body of the note.
 * @returns An array of headers with the level and text.
 */
function noteHeaders(noteBody:string) {
    const headers = [];
    const lines = noteBody.split('\n');
    for (const line of lines) {
        const match = line.match(/^(#+)\s(.*)*/);
        if (!match) continue;
        headers.push({
            level: match[1].length,
            text: match[2],
        });
    }
    return headers;
}

joplin.plugins.register({
	onStart: async function() {
        // Later, this is where you'll want to update the TOC
        async function updateTocView() {
            // Get the current note from the workspace.
            const note = await joplin.workspace.selectedNote();

            // Keep in mind that it can be `null` if nothing is currently selected!
            if (note) {
                const headers = noteHeaders(note.body);
                console.info('The note has the following headers', headers);
            } else {
                console.info('No note is selected');
            }
        }

        // This event will be triggered when the user selects a different note
        await joplin.workspace.onNoteSelectionChange(() => {
            updateTocView();
        });

        // This event will be triggered when the content of the note changes
        // as you also want to update the TOC in this case.
        await joplin.workspace.onNoteChange(() => {
            updateTocView();
        });

        // Also update the TOC when the plugin starts
        updateTocView();
	},
});
