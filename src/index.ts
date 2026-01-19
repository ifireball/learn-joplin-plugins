import joplin from 'api';
import { MenuItemLocation } from 'api/types';
const uslug = require('@joplin/fork-uslug');

let slugs = {};

function headerSlug(headerText) {
    const s = uslug(headerText);
    let num = slugs[s] ? slugs[s] : 1;
    const output = [s];
    if (num > 1) output.push(num);
    slugs[s] = num + 1;
    return output.join('-');
}

// From https://stackoverflow.com/a/6234804/561309
function escapeHtml(unsafe: string) {
    return unsafe
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

/**
 * Get the headers from a note body. This is quick and dirty and will not work for notes with underlined headers.
 * @param noteBody - The body of the note.
 * @returns An array of headers with the level and text.
 */
function noteHeaders(noteBody: string) {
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
    onStart: async function () {
        // Create the panel object
        const panel = await joplin.views.panels.create('panel_1');

        await joplin.views.panels.addScript(panel, './webview.css');
        await joplin.views.panels.addScript(panel, './webview.js');

        // Set some initial content while the TOC is being created
        await joplin.views.panels.setHtml(panel, 'Loading...');

        // Register command to toggle the header browsing panel
        await joplin.commands.register({
            name: 'toggleHeaderPanel',
            label: 'Toggle Header Browsing Panel',
            execute: async () => {
                const isVisible = await joplin.views.panels.visible(panel);
                if (isVisible) {
                    await joplin.views.panels.hide(panel);
                } else {
                    await joplin.views.panels.show(panel, true);
                }
            },
        });

        // Add menu item to View menu
        await joplin.views.menuItems.create('menuItem_toggleHeaderPanel', 'toggleHeaderPanel', MenuItemLocation.View);

        // Later, this is where you'll want to update the TOC
        async function updateTocView() {
            // Get the current note from the workspace.
            const note = await joplin.workspace.selectedNote();
            slugs = {}; // Reset the slugs

            // Keep in mind that it can be `null` if nothing is currently selected!
            if (note) {
                const headers = noteHeaders(note.body);

                // First create the HTML for each header:
                const itemHtml = [];
                for (const header of headers) {
                    const slug = headerSlug(header.text);

                    // - We indent each header based on header.level.
                    //
                    // - The slug will be needed later on once we implement clicking on a header.
                    //   We assign it to a "data" attribute, which can then be easily retrieved from JavaScript
                    //
                    // - Also make sure you escape the text before inserting it in the HTML to avoid XSS attacks
                    //   and rendering issues. For this use the `escapeHtml()` function you've added earlier.
                    itemHtml.push(`
                        <p class="toc-item" style="padding-left:${(header.level - 1) * 15}px">
                            <a class="toc-item-link" href="#" data-slug="${escapeHtml(slug)}">
                                ${escapeHtml(header.text)}
                            </a>
                        </p>
                    `);
                }

                // Finally, insert all the headers in a container and set the webview HTML:
                await joplin.views.panels.setHtml(panel, `
                    <div class="container">
                        ${itemHtml.join('\n')}
                    </div>
                `);

                // Listen for messages from the webview:
                await joplin.views.panels.onMessage(panel, (message) => {
                    if (message.name === 'scrollToHash') {
                        const hash = message.hash;
                        joplin.commands.execute('scrollToHash', hash);
                    }
                });
            } else {
                await joplin.views.panels.setHtml(panel, 'Please select a note to view the table of content');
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
