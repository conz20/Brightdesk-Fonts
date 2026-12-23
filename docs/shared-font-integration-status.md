# Shared font integration status

**Reviewed:** 20 December 2026
**Scope:** Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do and Workspace.

All ten products have the shared Font and Font size lists on `main`. Each carries an exact copy of Brightdesk-Fonts and Brightdesk-Type-Preview, recorded file by file in `src/vendor/fonts-vendored.json`. All ten have Type Preview `62e944b`, which draws a missing Calibri, Cambria, Arial, Times New Roman, Courier New, Georgia or Aptos with a built-in free font.

## Who owns what

- **Brightdesk-Fonts** owns the catalogue, licences, font files, downloads and checksums.
- **Brightdesk-Type-Preview** owns the font list, size list, font browser, preview and the connection to each product.
- The products keep only the code that applies a font to their own content. Change shared code in its own repository, then copy it to the products.

## What people see

| Font                                       | In the list                      | Offline                        |
| ------------------------------------------ | -------------------------------- | ------------------------------ |
| Built in (161 families)                    | Name only                        | Works from the first launch    |
| Online (1,918 families), not downloaded    | Name with a cloud and down arrow | Not available until downloaded |
| Downloaded                                 | Name only; the cloud is gone     | Works                          |
| Installed on the computer, including Aptos | Name only                        | Works                          |

Choosing an online font's name uses it straight away without keeping it. Choosing its cloud downloads it. Every file comes from its pinned official address and is checked by size and SHA-256 before use.

## Ten products

| Product   | Merged in                                                     | Checks on `main`                              |
| --------- | ------------------------------------------------------------- | --------------------------------------------- |
| Pages     | [#337](https://github.com/conz20/Brightdesk-Pages/pull/337)   | Product checks passed                         |
| Sheets    | [#104](https://github.com/conz20/Brightdesk-Sheets/pull/104)  | Passed                                        |
| Decks     | [#109](https://github.com/conz20/Brightdesk-Decks/pull/109)   | Passed                                        |
| Notes     | [#130](https://github.com/conz20/Brightdesk-Notes/pull/130)   | Could not start: GitHub account billing limit |
| Database  | [#87](https://github.com/conz20/Brightdesk-Database/pull/87)  | Passed                                        |
| Forms     | [#85](https://github.com/conz20/Brightdesk-Forms/pull/85)     | Passed                                        |
| Lists     | [#63](https://github.com/conz20/Brightdesk-Lists/pull/63)     | Could not start: GitHub account billing limit |
| Planner   | [#72](https://github.com/conz20/Brightdesk-Planner/pull/72)   | Passed                                        |
| To Do     | [#70](https://github.com/conz20/Brightdesk-To-Do/pull/70)     | Passed                                        |
| Workspace | [#77](https://github.com/conz20/Brightdesk-Workspace/pull/77) | Passed                                        |

The Notes and Lists test suites passed when run directly on Linux before merging.

## Completed and verified

- Catalogue, licences, downloads, checksums and offline reuse: tested on Windows, macOS and Linux by this repository's workflow.
- Installed-font collectors (DirectWrite, Core Text and Fontconfig): built and tested on Windows, macOS and Linux by Type Preview's workflow.
- Font and size lists: used in a real window of all ten products on Linux.
- Using an online font and downloading one with its cloud: used in real windows of Pages, Sheets and Lists on Linux.
- Jomolhari and Uchen, two Tibetan fonts under the SIL Open Font License 1.0, can now be downloaded: both font files and both licences were fetched from their pinned addresses and matched their sizes and SHA-256.
- Missing Windows and Office fonts: when a document asks for one the computer does not have, a built-in free look-alike is drawn and the document keeps the name. This covers Calibri, Cambria, Arial, Times New Roman, Courier New, Georgia and Aptos, and since [Type Preview #18](https://github.com/conz20/Brightdesk-Type-Preview/pull/18) also Verdana, Tahoma, Segoe UI, Trebuchet MS, Century Gothic, Franklin Gothic, Arial Narrow, Impact, Comic Sans MS, Garamond, Book Antiqua, Palatino Linotype, Consolas, Lucida Console, the Japanese, Chinese and Korean Windows fonts, Segoe UI Emoji and Segoe UI Symbol. Synced into all ten products; checked in the Pages window on Linux, where Verdana drew Open Sans and Consolas drew Cascadia Mono. Since [Fonts #22](https://github.com/conz20/Brightdesk-Fonts/pull/22) and [Type Preview #19](https://github.com/conz20/Brightdesk-Type-Preview/pull/19), Segoe UI is drawn with Microsoft's own open-licence Selawik (Light, Regular, Semibold and Bold), which is built in.
- The Sheets, Pages and Decks font tests (Word, Excel and PowerPoint fonts, words with their own looks, the font window, the catalogue and its network boundary) pass on Windows and Linux in each product's font-checks workflow ([Sheets #154](https://github.com/conz20/Brightdesk-Sheets/pull/154), [Decks #162](https://github.com/conz20/Brightdesk-Decks/pull/162), [Pages #397](https://github.com/conz20/Brightdesk-Pages/pull/397)); on macOS the font tests have passed for all ten products: Pages, Sheets, Decks, Notes, Database, Forms, Lists, Planner, To Do and Workspace. None has failed. Notes, Database, Forms, Lists, Planner, To Do and Workspace run their font tests (the font window, the catalogue and its network boundary, and the words of the window) on Windows, macOS and Linux in the same way; before their first Windows run, a Windows-style checkout found that six of them had a test that read source as if lines ended only in \n, which is now fixed. The first Windows run found that Windows checkouts changed the line endings of the font licences in Pages, so they no longer matched their checksums; Pages now keeps them byte-for-byte.
- Word, Excel and PowerPoint files saved by LibreOffice 24.2: opened in Pages, Sheets and Decks on Linux, keeping every font and size, including Word paragraph styles, table cells and half sizes such as 10.5.

## Implemented but not fully verified

- Installed copies of the products on Windows and macOS.
- Installed-font recognition inside the products on Windows and macOS. The products read installed fonts through Electron's local-font support, so no separate helper has to be packaged.
- Printing in every language, and use with a screen reader.

## Known gaps

- Pages keeps fonts and sizes when it saves and opens Word files, including those set by a Word style, a table style, the theme or the document's defaults ([#344](https://github.com/conz20/Brightdesk-Pages/pull/344), [#345](https://github.com/conz20/Brightdesk-Pages/pull/345), [#348](https://github.com/conz20/Brightdesk-Pages/pull/348), [#375](https://github.com/conz20/Brightdesk-Pages/pull/375)). Fonts a table style sets for its header and total rows are used too ([#384](https://github.com/conz20/Brightdesk-Pages/pull/384)). So are the fonts a table style sets for its first or last column and banded rows ([#390](https://github.com/conz20/Brightdesk-Pages/pull/390)), and the separate fonts Word gives Chinese, Japanese, Korean, Arabic, Hebrew and other non-Latin text, checked in the Pages window on Linux ([#391](https://github.com/conz20/Brightdesk-Pages/pull/391)). Where Word marks words for an East Asian or complex-script font (a font hint), their curly quotes, dashes and accented letters take that font too, checked in the Pages window on Linux ([#394](https://github.com/conz20/Brightdesk-Pages/pull/394)). Files made by Microsoft Word itself have not been tried.
- Decks keeps the fonts of PowerPoint titles, text and text boxes, including those set by a layout, slide master or theme ([#117](https://github.com/conz20/Brightdesk-Decks/pull/117)). Words inside one text box keep their own font, size, bold, italics, underline and colour when opened, edited, typed in and saved back to PowerPoint, checked in the Decks window on Linux ([#149](https://github.com/conz20/Brightdesk-Decks/pull/149)); choosing some words and using the Home ribbon's font, size, bold, italic, underline or colour tools changes only those words, checked in the Decks window on Linux ([#151](https://github.com/conz20/Brightdesk-Decks/pull/151)), and Ctrl+B, Ctrl+I and Ctrl+U do the same for bold, italics and underline ([#152](https://github.com/conz20/Brightdesk-Decks/pull/152)). Find and replace keeps a box's word looks ([#153](https://github.com/conz20/Brightdesk-Decks/pull/153)). A slide's title and body keep words with their own looks too, from PowerPoint files, while typing and when saved, and chosen words can be restyled ([#154](https://github.com/conz20/Brightdesk-Decks/pull/154)), and find and replace and the outline keep them ([#155](https://github.com/conz20/Brightdesk-Decks/pull/155), [#156](https://github.com/conz20/Brightdesk-Decks/pull/156)). The title and body are edited as rich text, so the text cursor and highlight sit on the words even when their sizes or fonts differ ([#157](https://github.com/conz20/Brightdesk-Decks/pull/157)). Table cells use the slide's font. A slide made only of free text boxes, as LibreOffice saves it, keeps each box's place and font ([#147](https://github.com/conz20/Brightdesk-Decks/pull/147)). Older .ppt files keep word looks inside a title, text or text box too ([#159](https://github.com/conz20/Brightdesk-Decks/pull/159)). Files made by Microsoft PowerPoint itself have not been tried.
- Sheets keeps the font and size of each Excel cell ([#111](https://github.com/conz20/Brightdesk-Sheets/pull/111)), and words in different fonts inside one cell keep their own font, size, bold, italics, underline and colour when opened, drawn, typed in and saved, checked in the Sheets window on Linux ([#144](https://github.com/conz20/Brightdesk-Sheets/pull/144)). Rows grow to fit their largest words, and row heights set in an Excel file are kept ([#146](https://github.com/conz20/Brightdesk-Sheets/pull/146)). Changing a whole cell's font, size or colour from the ribbon reaches the words inside it too ([#147](https://github.com/conz20/Brightdesk-Sheets/pull/147)), and while writing in a cell, chosen characters can be given their own font, size, bold, italics, underline or colour from the ribbon or with Ctrl+B, Ctrl+I and Ctrl+U, checked in the Sheets window on Linux ([#149](https://github.com/conz20/Brightdesk-Sheets/pull/149)). Fill down and Fill right copy those looks with the words, checked in the Sheets window on Linux ([#150](https://github.com/conz20/Brightdesk-Sheets/pull/150)). Escape while writing in a cell takes back the looks given to chosen characters, as in Excel, checked in the Sheets window on Linux ([#151](https://github.com/conz20/Brightdesk-Sheets/pull/151)), and so does Escape in the formula bar ([#153](https://github.com/conz20/Brightdesk-Sheets/pull/153)). Files made by Microsoft Excel itself have not been tried.
- Notes, Database, Forms, Lists, Planner, To Do and Workspace keep their fonts in their own files. They do not save Word, Excel or PowerPoint files with chosen fonts.
- Aptos is recognised only when it is installed. Where it is missing, Roboto is drawn, which is not the same width, so lines may break in other places. Its licence does not let Brightdesk supply it. See the [Aptos review](microsoft-aptos-font-compatibility-2026-12-14.md).

## Sources

| Source                                               | Handling                                                                                                                    |
| ---------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| Google Fonts                                         | Pinned official source; each family's licence is checked                                                                    |
| ArtCraft                                             | Archivo and Geist Mono, with their original names and licences. See the [intake record](artcraft-font-intake-2026-12-14.md) |
| Microsoft open-font projects                         | Included only where that project's licence allows it                                                                        |
| SIL Global, Noto and other publishers                | Pinned official sources with licence checks                                                                                 |
| Aptos, Calibri and other proprietary Microsoft fonts | Recognised when installed; never supplied                                                                                   |
