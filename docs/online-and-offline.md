# Online and offline fonts

The Brightdesk font library has two parts. Every application gets both through the same [font library interface](font-library-interface.md).

## Offline part

Always available, with no internet connection:

- fonts bundled with Brightdesk;
- fonts the person has already downloaded;
- fonts already installed on the computer, including Aptos when it is there;
- the full font list, from the shipped catalogue or the last one downloaded;
- previews, licences, and installing or removing a ready font.

In a snapshot, these fonts have `status: "ready"` or `installedOnSystem: true`.

## Online part

Used only when a person asks for it:

| Action | Call | Where it goes |
| --- | --- | --- |
| Download a font | `download(id)` | The publisher's pinned official source |
| Check for new fonts | `refreshCatalogue()` | The published Brightdesk catalogue |
| Get a publisher-only font such as Aptos | Open `source.url` | The publisher's own page |

In a snapshot, downloadable fonts have `status: "download-required"`.

## Moving between them

A downloaded font joins the offline part once its size, checksum and licence have passed. It stays there until the person removes it. If the connection drops during a download, nothing changes and the error code is `FONT_OFFLINE`.

A font that a newer catalogue no longer lists remains usable if it was downloaded.

## Where people see it

The [font browser and font picker](https://github.com/conz20/Brightdesk-Type-Preview/blob/main/docs/integration.md#online-and-offline) in Brightdesk-Type-Preview show both parts, follow the connection and pause only the online actions when it is lost.
