# @magicians/ui

A Nuxt layer with The Magicians Trunk's shared look and components. It brings Nuxt UI, The Trunk's theme and base styles, and the components that The Trunk's dashboards and desktop apps share. GrimSpec uses it too.

## Install @magicians/ui

Run each command in the folder of your Nuxt app. To make a new app first, run this command, and then go to the folder `my-app`:

```
pnpm create nuxt@latest my-app
```

The install of the new app can stop with `ERR_PNPM_IGNORED_BUILDS`, which names esbuild. The steps below allow that build and finish the install.
Two of the package's dependencies, esbuild and vue-demi, run a build script when they install. pnpm runs a dependency's build script only when your project allows it, and can stop the install otherwise.
First, allow the two builds. Add these lines to the `pnpm-workspace.yaml` in your project's root, and make the file if your project has none:

```
allowBuilds:
  esbuild: true
  vue-demi: true
```

Then install the package, and the icons that its components use:

```
pnpm add @magicians/ui @iconify-json/lucide
```

The package does not install the icons. In an app without `@iconify-json/lucide`, your app's server gets the icons from Iconify's public server.
pnpm can also list vue-router as a package that waits for your approval. The layer works without that approval.
Your app also needs `nuxt` and `vue`, which a new Nuxt app has. The parts for a desktop app also need `electron` (see: Desktop apps).

## Use the layer

1. Install the package and the icons.
2. Add the layer to your app's `nuxt.config.ts`. A new Nuxt app has settings of its own there, which can stay:

```
export default defineNuxtConfig({
  extends: ['@magicians/ui'],
});
```

3. Put a first page in your app's `app/app.vue`, in place of all that is there:

```
<script setup lang="ts">
import { ref } from 'vue';
import { UButton } from '#components';
import MagiciansApp from '@magicians/ui/app/shell/MagiciansApp.vue';
import MagiciansReasonButton from '@magicians/ui/app/tooltip/MagiciansReasonButton.vue';
import MagiciansTooltip from '@magicians/ui/app/tooltip/MagiciansTooltip.vue';
import { useMagiciansUnavailable } from '@magicians/ui/app/tooltip/useMagiciansUnavailable.ts';

useMagiciansUnavailable();
const cards = ref(0);
</script>

<template>
  <MagiciansApp>
    <main class="flex items-center gap-4 p-8">
      <MagiciansReasonButton
        icon="i-lucide-plus"
        label="Add a card"
        says="Puts one more card on the table"
        :reason="cards === 3 ? 'The table holds 3 cards' : undefined"
        @click="cards += 1"
      />
      <UButton
        icon="i-lucide-minus"
        label="Take a card"
        :aria-disabled="cards === 0"
        :title="cards === 0 ? 'The table has no cards' : 'Takes one card off the table'"
        @click="cards -= 1"
      />
      <p>Cards: {{ cards }}</p>
    </main>
    <MagiciansTooltip />
  </MagiciansApp>
</template>
```

4. Start the app, and open the address that it prints:

```
pnpm dev
```

The page shows two buttons and a count. Rest the pointer on a button, or go to it with Tab, and its tooltip shows. While the table has no cards, Take a card is in grey. A press on it does nothing, and its tooltip says why.

MagiciansApp is the root of the page. Use it once per app. MagiciansTooltip shows the `title` of each control. Mount it once per page.
useMagiciansUnavailable drops each press on a control that is `aria-disabled`. Call it once per page. Without it, Take a card still acts while it is in grey.
A page in the dashboard frame, MagiciansDashboardShell, has the tooltip and drops such presses already. It needs neither of the two.

Your app's pages then use the theme. A page imports each component that it uses by its path. For the node editor, that is `import MagiciansNodeEditor from '@magicians/ui/app/node-editor/MagiciansNodeEditor.vue'`. A component of Nuxt UI comes by its path in `@nuxt/ui/components/` the same way.
An app imports each other module of the layer by its path too, such as `@magicians/ui/app/windowing/layout.ts`. The layer registers none of its components, composables or utils for auto-import, so an app imports each one, with its own auto-imports on or off. Each feature has one folder under `app/`, such as `app/tree/` for the tree, with its components, code and types together. The [reference](https://magicianstrunk.org/ui/reference/api) gives each module, from its TSDoc. The [playground](https://magicianstrunk.org/ui/playground/) shows each component, with its stories and examples. A checkout runs the same playground (see: Develop @magicians/ui).

## Develop @magicians/ui

A component comes here, with a Storybook story, when a SERVICE first needs it. Nobody builds it inside the SERVICE.
Run each command in the package folder. To run the layer on its own, run this command. A Nuxt layer's dev modules resolve only inside a host app, so it runs in a small app of its own.

```
vp run dev
```

In dev, an app that extends the layer serves on localhost. Its Nitro worker listens on a port there, not on a socket in the temp folder. On macOS, a socket's path holds at most 104 characters, and a temp folder in a worktree can make it longer.
The app's page `/windowing` shows a Workbench whose tabs, sashes and strips you can move.
The playground is this package's Storybook. To open it from your checkout, run this command:

```
vp run storybook
```

* Stories - each component has a main story. Its controls change the component's props.
* Examples - eight groups of components have an example: Forms, Native controls, Windowing, Menus, Tooltips, Cards, Dashboard frame, and Tree and reader. Windowing has a second one, for preview tabs. Each one does one task with made-up data, and answers each click and key. The Code panel shows its code, which can start a page of your app.
* Light and dark - the toolbar switches the stories between Light, Dark and System.

The static build of the playground also works under a path of a site, such as `/ui/playground/`. To check this, run these commands. The first one installs a headless Chromium in the checkout's `.scratch/` folder. The last one serves the build under that path, and opens it in that browser. CI does not run this check.

```
vp run live:browser
vp run build
vp run live:check
```

## Cards

* MagiciansCatalogCard - something that The Trunk can install or set up, with its name, its description, and its icon and version where it has them. Its button says what it does, Install unless the card names another action. Once it is installed, an Installed badge shows in place of the button. A panel with buttons of its own puts them in the card's `actions` slot.
* MagiciansAppCard and MagiciansPackageCard - an app and a package of a catalog. Each is a MagiciansCatalogCard with marks under its name and version. One mark says where the work comes from, Open Source Package or Our Package. Includes Payments and Includes AI Features show where they apply. The app that shows the catalog decides the state and the marks of each card. A card with no icon of its own shows one for an app or for a package.
* MagiciansServiceCard - a SERVICE in a PROJECT, with its state. A SERVICE that provides a widget has it on its card, with the widget's title and body. The widget has a link of its own only where that leads somewhere else than the dashboard. A SERVICE whose processor or memory is near its limit says so. The card links to the SERVICE's dashboard, and to each of its other apps in a new tab. A link that The Trunk can't open safely does nothing, and its tooltip says why.
* MagiciansServiceList - every SERVICE, in groups by PROJECT. A summary line counts the SERVICEs running and broken, and All and Running filter the list. Each PROJECT has its own heading, with a MagiciansServiceCard for each of its SERVICEs. A PROJECT with no SERVICEs still shows, and says so. While the list loads, skeletons stand in for the summary and the cards.
* MagiciansWidgetCard - a SERVICE's widget, with its title and a button to the SERVICE's dashboard. Its body shows one of five kinds, each a component of its own. MagiciansWidgetStat is one big value, with its unit and label. MagiciansWidgetList is rows of a label, each with a value and a link where it has them. MagiciansWidgetLink is one button to somewhere. MagiciansWidgetStatus is OK, Warning, Error or Not known, with a message where it has one. MagiciansWidgetChart is a line or bars for each series, with the series named under it. A link that The Trunk can't open safely does nothing, and its tooltip says why.
* MagiciansTodoPanel - the Launcher's to-do panel: changes that wait for approval, onboarding steps, and what someone asks of the person. Each to-do, a MagiciansTodoItem, links to where it is done and names its PROJECT. A to-do whose link The Trunk can't open safely shows its title alone. With no to-dos, the panel says "Nothing waits for you."

## "Trunk" UI

* MagiciansDashboardShell - the dashboard frame, which is the frame of every dashboard and the Launcher. Its wizards are in a column on the left of the page, which starts collapsed to a strip that brings it back. Once the person opens or collapses the column, it keeps that choice, as it keeps its size. On a narrow screen, the column is a drawer.
* windowing - the one layout of editor groups, splits and drawers. See Windowing.
* MagiciansAiToggle - the AI switch: a light beside an on and off switch. The light is green while AI is on and red while it is off. It is yellow while AI is on its way on or off, broken or not known. A person who can't flip the switch still reaches it with the keyboard, and its tooltip says why.
* MagicError - an error from a SERVICE, with its message as its title. Its Details show the error's status and data, where it has them.
* MagiciansAiSpendPanel - the AI spend total, what each group cost, such as each model or each person, and what each day cost. MagiciansAiSpendDays draws the days as bars. Each key shows against its budget. Its bar turns red from 90 percent and yellow from 70.
* MagiciansTypewriter - text that types itself out. A page that sets `instant`, as its "Show it all" button does, shows the rest at once. So does a person who asks for less motion. The text still to come keeps its room, so nothing under it moves.
* MagiciansTip - says what something will do. "Don't show this tip again" is the default choice, and "Close, and remind me later" is the other.
* MagiciansAppLinks - a SERVICE's "Open `<app>`" links, in the dashboard frame's footer and on the Launcher's SERVICE cards only. The frame leads back to the Launcher above the dashboard's name. A link that The Trunk can't open safely does nothing, and its tooltip says why.
* MagiciansFolderPicker - picks a folder that The Trunk can reach, with nothing to type: a browser over the shared root, or the system dialog in the desktop app. It can pick any folder, a PROJECT, or a new folder. When the system dialog fails, the picker says why, and keeps the folder that the person chose before.
* MagiciansTooltip - the page's one tooltip, which mounts once per page. With no `groups`, every tooltip shows. An app with tooltip groups passes them in `groups`, and an area marked `data-tooltip-group` then shows its tooltips as its group says. A group that the app doesn't name shows them. A control marked `data-tooltip="name"`, such as a row of a list, has its name as its `title`. Its tooltip is that name alone, and shows only while the name is cut off. A row with another text that can be cut has that text in its `title` too, on a line of its own. While a group is off, an icon-only control's tooltip still shows, unless the group turns icon tooltips off too. Some show whatever the groups say: one marked `data-tooltip="always"`, which explains a term, a disabled control's reason, and the full text of a name cut off to fit. A menu item that opens a submenu shows no tooltip unless its group turns on `submenus`. The tooltip then sits on the side of the menu away from the submenu. For the pointer, a tooltip sits at the pointer, below or above the whole control. A control higher than 4rem, such as a card, has it at the pointer itself. For the keyboard, it sits beside the control, where it covers no other control. Where each place beside it covers one, it takes the nearest place in the view that covers none. A view with no such place near the control leaves it beside the control, where it covers the fewest. While the item is disabled, its reason always shows. Its text is a little smaller than the `textSize` it is given, and wraps short of the window's edges. The shared theme gives it its frame, and gives Nuxt UI's own tooltips the same frame.
* MagiciansApp - the root of every app's page, in place of Nuxt UI's `UApp`. It gives every app the same toasts: a person can choose a toast's words to copy them, and its close button has a tooltip.
* MagiciansReasonButton - a button that says why it can't be used. With a reason it is aria-disabled, not disabled: it stays in the tab order, a press does nothing, and the reason is its tooltip (title) and its screen-reader description. Only a reason disables it, so a disabled one always says why. With no reason it is a plain button.
* MagiciansToolButton - an icon action of a toolbar or a tab bar: a bare icon, with a fill under the pointer. Its icon is smaller than a tab's symbol, so a button does not look like a tab. It takes an accessible name, and a tooltip that says what a click does. With a reason it is aria-disabled, as MagiciansReasonButton is. While its action runs, a wheel turns in place of its icon.
* MagiciansToolToggle - an icon toggle of a toolbar or a tab bar. While it is on, the primary colour fills it. While it is off, it is a muted icon. Its accessible name stays the same, and its tooltip says what a click does now, such as "Shows the Minimap" or "Hides the Minimap". With `named`, its name shows after its icon. With no icon, its name shows alone, for a toggle with no common symbol. With a reason it is aria-disabled, and one that is on keeps its look.
* MagiciansToolMore - the More button at the end of a bar that is one row at every width, and the menu of the controls that the row has no room for. The composable useToolsFit gives how many of the bar's controls show, from the least width of each.
* MagiciansToolMenu - a menu button of a toolbar, for a choice there. It shows its value alone, and its name is in its accessible name. In a narrow bar it shrinks and cuts its value, and its tooltip gives the whole. An item with a `swatch` has a dot of that colour before its label. With `short` it is only as wide as its value, and shares a narrow bar evenly with the others like it. With a reason it is aria-disabled, and opens nothing.
* MagiciansToolChoice - a choice in a toolbar, on MagiciansToolMenu. It takes the items of MagiciansSelect and a value, and ticks the value in its menu. An item that is unavailable stays in the list, with why in its tooltip.
* [ICON\_DISABLED\_LOOK](https://magicianstrunk.org/ui/reference/api/app/theme/disabled-look/variables/ICON_DISABLED_LOOK) - an icon-only button that the person can't use draws its icon in grey at full strength, at 3:1 on the page and on a raised surface, apart from an enabled icon. The theme gives Nuxt UI's icon-only buttons the same look. Where the person's computer asks for more contrast, the grey is stronger, and the icon still draws at full strength.
* MagiciansTitleBar - a window's own title bar, across its top, with the window's name in its centre and the window's own buttons at its end. Its `start` slot takes what stands at its start, such as the row of layouts. The name's tooltip says more where there is more, such as where a project is on the computer. In the desktop app on macOS, the bar leaves the window's buttons their room at its start. See Windowing, The window's own bar.
* MagiciansConfirm - a button that asks first, in a dialog, and acts only when the person says so. The dialog's button is named for the action, and "Not now" closes it and does nothing. The dialog can first read what it shows, with a skeleton while it reads, and it says why when the read fails. While its own command runs, the button says what it is doing and waits. While another command runs on the same thing, or the button can't act yet, a press does nothing, and its tooltip says why. The page runs the action, and shows any failure itself.
* MagiciansContextMenu and MagiciansDropdownMenu - Nuxt UI's right-click menu and dropdown menu, as every app draws them. An item that the person can't choose shows only its label. It opens no submenu, and shows no arrow for one. Any other item that opens a submenu passes on its `title` too, which the page's tooltip shows where its group asks for it (see: MagiciansTooltip). `opensLater` makes an item whose submenu the menu builds only as it draws the item. So a menu can hold a tree of thousands of items. A menu takes the `data-tooltip-group` mark of the area that it opens from, so its tooltips follow that group. The reason of an item that the person can't choose is its tooltip and its screen-reader description, never a line under it. A submenu made with `opensLater` draws its first 100 items, and the next 100 each time the person nears the end.
* Native controls - MagiciansNativeCheckbox, MagiciansNativeRadios, MagiciansNativeSelect and MagiciansNativeNumber are the system's own tick box, radios, select and number field, in the theme. Each shows the value that the page gives it, so a change that the page doesn't take goes back. A tick box can be a switch to a screen reader. Radios sit under a legend that names what they choose, and can be cards with a description each. A card shows three lines of its description, and the whole of it is its tooltip. A number field takes only the numbers that its limits allow, and an optional one can be left empty. A select in a form field takes the field's label. A select's closed box has the look and the arrow of Nuxt UI's select, and its list is the system's. While the person can't use the tick box, the radios or the number field, it stays in reach of the keyboard, a change does nothing, and its tooltip says why. One radio can be off on its own, with its own reason.
* MagiciansSelect - a select where some choices can't be chosen now, each with its reason. Such a choice stays in reach of the arrow keys and a screen reader, dimmed, and a choice of it does nothing. Its reason is its screen-reader description, and the select's tooltip lists every reason. A choice can have a note under it instead, can show in grey italic when its value follows from elsewhere, and can have a MagiciansSwatch of its colour. Where every choice can be chosen, the native select serves.
* MagiciansSwatch - a dot of a colour, before the label that names it. A screen reader reads the label and not the dot, so the colour is never the only signal. A thin ring keeps a pale colour in sight against the page.
* MagiciansColourWell - the system's colour well, in the theme. It tells of a colour once the person settles on it, and shows grey while it has none. While the person can't change the colour, its picker stays shut, and its tooltip says why.
* MagiciansStatusBadge - a state, such as a SERVICE's or a task's, as a badge in the person's words.
* MagiciansSkipLink - a link that skips past the page's chrome. It is the first stop for Tab, and is out of sight until it has the focus. Then it shows at the top of the page, and moves the focus where it says.
* MagiciansPagePanel - a dashboard page, with its title in the bar along its top and room on the right for the page's buttons.
* MagiciansPanelBody - what a panel shows under its tab, in a side bar or along the bottom of the window. Its tab names the panel, so nothing in it repeats the name. The panel's own buttons stand in one row at its top, and stay there while the rest scrolls. Its padding and the space inside a group are 0.5rem. A panel with nothing in it shows its one `empty` line, which says what is missing or what to do.
* MagiciansPanelSection - a group of a panel's controls or rows. A thin line sets it apart from the group before it, with 1rem between the two. Its heading stands over two or more controls or rows, with the group's own buttons beside it. With `single`, a group of one row keeps its heading for a screen reader only.
* MagiciansListRow - a row of a list that a click chooses, such as a step of a history or a commit. The current row has an edge in the primary colour. A row that is a toggle, such as a style that the text has, has the look of a toggle that is on. With a reason it is aria-disabled, as MagiciansReasonButton is.
* MagiciansFold - one line that opens what is under it, and closes it again, such as Show the output. Its chevron points down while it is open, and its tooltip says what it shows.
* MagiciansTextLink - a link in a text whose click does something in the app, such as the title of a document that it opens. It has the size of the text around it, and a line under it.
* MagiciansPageHeader - a section's heading: its title, what it is for, and its actions on the right.
* MagiciansLevelStrip - the screen's level, Learning, Tinkering, Working or Professional, as a row of coloured chevrons. A level changes how a screen looks, never what a person can do on it. Each level's tooltip says what it shows, and says so when the page looks the same at every level. A page can leave out a level with `levelsNotOffered`, which gives the reason for each such level. That level is disabled, and its reason is its tooltip. A page that does not offer the level that the person chose shows the nearest one that it offers, the simpler on a tie. The choice stays, and comes back on a page that offers it. MagiciansLevelBar and the dashboard frame take the same `levelsNotOffered`. In a plain browser, MagiciansLevelBar puts the strip above a dashboard, and the dashboard keeps its own level. The desktop app's frame has its own.
* MagiciansLayoutsDialog - Window > Layouts: the app's built-in layouts, then the saved ones. Restore puts a layout back, and Delete takes a saved one away. A name field saves the window's layout. See Windowing, Layouts.
* MagiciansTooltipSettings - Settings' rows for an app's tooltip groups. For each area, they say whether its tooltips show, and while they don't, whether its icons' tooltips go too. Show submenu tooltips says whether the area's menu items that open a submenu show theirs, and it is off at first. A switch that has no effect now is disabled, says why, and keeps its value. With `titled`, the rows keep their heading for a screen reader only, for a page that shows the name already.
* MagiciansReader - a window that reads a set of pages, as GrimSpec's Help and a docs site do. Under its title bar, Pages sits beside the page, and a panel of the page's headings can sit on the other side. Each panel folds to its strip, slides over a narrow window, and gives up width at its sash. The page fills the rest. A page with no headings to list can go without their panel. It then takes all of the panel's room, and Pages keeps its width. It has one tab, or with `openPages` a tab for each open page, in the order that the app gives them. A page can bring panels of its own with `panels`, in place of its headings. Each starts beyond the page or along the bottom of the window. While that page shows, every panel moves by its tab, as Move a tab says, and joins any group but the page's own. The Move Tab button of a tab bar lists the same moves for the keyboard. A panel along the bottom starts as tall as its content. The window keeps the layout of that page apart from the layout of the others.
* MagiciansTree - a tree of items, as GrimSpec's binder shows it: each item, and under an open one the items it holds. The app draws each row, with a real button or link for each click. Each row has its name for a screen reader. While the name is cut off, the row's tooltip is the whole name. An item that `explain` gives words for, such as the Draft, always has those words as its tooltip. Each row is a MagiciansTreeRow. It draws again only when its own state changes, such as a change of selection. GrimSpec's binder, Help's Pages and a docs site's Pages use it.
* MagiciansItemTree - a tree to look through and to choose from, whose items nobody changes there, such as the files that a compile writes. Each row has its fold button, its icon and its name, and a slot for marks after the name. It is one stop for the Tab key. The tree's keys pass a row by, and a click, Return or Space chooses it.
* MagiciansTreeFold - the button that folds a row of a tree, or opens it, as a chevron that points down while the row is open. A row that holds nothing keeps the button's room, so the titles line up. The tree's own keys fold a row too, so the button takes no focus.
* MagiciansTreeName - the name of a tree's row, as the button that a click presses. The row itself takes the focus and the keys, so the button takes neither.
* [useTreeKeys](https://magicianstrunk.org/ui/reference/api/app/tree/useTreeKeys/functions/useTreeKeys) - one set of keys for every tree: GrimSpec's binder, Help's Pages and a docs site's Pages, which work as GrimSpec's binder does. By default, Space and Return open the row, and GrimSpec's binder gives Return to Rename instead. A tree with one choice at a time moves where Shift with an arrow would take a selection on. On a Mac, Option-Up and Option-Down go to the first and last row. Home and End scroll the element around the tree that scrolls, or else the page, to its very top and bottom, and leave the focus and the selection where they are. Option with Right or Left works only on a Mac. Off the Mac, Home and End go to the first and last row. Off the Mac, * unfolds every row beside it that holds others, and Alt with Left or Right stays Back and Forward. The app carries out each move, so it decides whether the choice follows the keys or only the focus, and an app whose person can change its keys, as GrimSpec's Settings can, gives the tree its own `actionOf`.
* reading.css - the reading look of a page, as GrimSpec's Preview shows a document and a docs site shows its pages. It gives a page back its headings, lists, code and tables, in the theme's colours, light or dark. An app sets the text's size and the page's width over it.
* MagiciansJsonForms - a wizard's form, which JSON Forms draws on Nuxt UI from the wizard's schema. In a desktop app it draws the system's own select, tick box and number field, as the native controls do. A SERVICE's dashboard is a web page, and keeps Nuxt UI's. The wizard lines below say what its fields do.
* MagiciansStepper - a wizard's steps in a row, each one button with its number and its title. Each step's tooltip says where it goes, such as "Goes to Format", or that its step is open. A click on any step shows it, in any order. The steps share the row's width. With `inline`, each title stands beside its circle, so the row is one line high. Where the titles don't all fit, only the step that shows keeps its title in sight. The others show their circles, and a screen reader still names them. Where the circles don't fit either, the row scrolls sideways, and the step that shows scrolls into sight. It moves at once for a person who asks for less motion. A JSON Forms Categorization draws its steps with it.
* MagiciansNodeEditor - a network of nodes, on Vue Flow: each node has its input and output ports, and a wire joins an output to an input. A node can carry a bypass flag, a display flag and a mark. A group node opens to the network it holds, and the path above the network leads back out. Where the app turns it on, a group instead expands in place: its card grows to show the nodes it holds, the nodes right of it and below it move aside, and the same button collapses it. The nodes inside move as the others do, and keep their places from the group's own corner. Tab goes to the group, then through its nodes in the app's order, then on. In the list form, the same button lists the group's nodes under it, indented. A list node holds ordered rows, each with its own bypass. The app gives the nodes, the wires and the kinds of node, and makes each change that the editor asks for. The app hears which node the person chose, so an inspector beside it can show that node. Under a node's own body, past a rule, the app can add contents of its own, such as the documents that the node holds. A drag or the wheel there stays with those contents and leaves the network still. A node whose body the app draws in full shows none. Under a node's name, the app can also draw a view of what the node opens. In a node that `plays`, the app hears each press and each key in the view. Such a press neither moves the node nor pans the network, and scroll still pans it. The list form shows the view only of a node with `viewListed`. Each node, port, flag and row takes the keyboard. A press on an output port starts a wire, and a press on an input port ends it. Where the app gives a reason, each control stays, disabled, with the reason in its tooltip. A node, and a frame, can say what its step does, first in the tooltip of its name. A node can take a width of its own. It can also take a height, which keeps its card at one size and cuts off what doesn't fit. A long name wraps in such a card. With `movable` off, each node keeps the place that the app gives it. The app can give a node an action, with the sentence that its tooltip says, and Enter or the node's button runs it. Where that action shows a page, the app gives the node the page's `address` too, and the button is a link to it. A node can have a `heading` level, which makes its name a heading for a screen reader. Where the app asks, scroll pans the network, and a pinch or Command-scroll, Ctrl-scroll off the Mac, zooms it. Tab moves through the nodes in an order that the app gives. When a key moves the focus to something out of the view, the network pans to show it. In a network that the person can't change, Tab skips the ports. It skips them over stages too, where the app keeps the wires as they are. Over stages, the arrow keys go from the title of a box or a frame to the nearest one that way. Left and Right go from box to box, and from the title of a frame to that of another. Tab stops there at one box of each stage, the one that had the focus last, with its controls. Below a width that the app gives, the network shows as a list of its nodes in that order, each with its group and action buttons. The list keeps its scroll while the app holds it off the page in a KeepAlive. The network fits its pane as it opens. It fits again each time the pane changes size, until the person moves or zooms it. From then on their place and zoom stay, until they fit the network again. The view also stays still while the focus is in a node's settings. Over stages, a zoom to a box shows the whole box. Where that would leave only its title, the box shows from its top instead. As the pane gets smaller, the box stays whole in it, until the person moves the view or works in a form. An app can put Zoom in and Zoom out in a bar of its own. Its buttons call the editor's `zoomIn` and `zoomOut`, and `zoomButtons` set to `false` takes the editor's own two away. A node's settings show as a form in its box, each setting a row under a heading that folds. While a box is out of the view or zoomed out, its rows leave the page, and the box keeps its height. They come back as the box nears the view. They also come back as Tab reaches them, and stay while the focus is in them. A screen reader hears in the name of such a group that its settings show on focus. Find in page doesn't find a row that is off the page. A row can be off as a whole, with its reason. The forms load with the editor. An app whose nodes seldom have settings can load them apart: it sets `nodeEditor: { formsApart: true }` in its `nuxt.config.ts`. A skeleton then stands in the place of a form until it has loaded. A form with many rows can have a search, which the app gives in `search` with the text of each row. It shows the rows whose text holds the words typed, and says how many match. The app can also name choices of a row that the person can't pick, each with a reason, in `unavailableChoices`. MagiciansSelect then draws the row, and every other row of choices keeps the system's own select. In a network of stages, the step menu shows each stage's circle and name. Where the names don't all fit, only the stage in the middle of the view keeps its name. The stages follow one another from left to right, or from top to bottom with `direction` set to `down`. The app can turn the network while it shows, and the turn keeps the stage in view.
* MagiciansNodeForms - the forms of the same nodes on a plain page, with no canvas. Each node is a box with its rows, as MagiciansNodeEditor draws them, and gives the same changes. The page can ask it to open a row and put the focus there. It can also take a press on a row that only shows a text. In a form with a search, Enter then takes the first row that the search finds, which shows marked. GrimSpec's Configure uses it.
* Wizard options - a field can be a folder, with the picker, and can take its value from another field. A wizard sets what it says once it is done, and what its button says while the command runs, such as `Adding...`. A form locks while it sends. A wizard can also ask for a field only when it needs it. A read-only query, which takes the fields that it names, says whether to ask for it and why. While the query runs, the field is a skeleton and Submit waits. When the wizard asks for the field, its explanation is the query's reason, or why the query failed. A field that the wizard does not ask for sends no value. A field that a link fills in with an id can show the name of what it refers to. A read-only query that its `labelFrom` option names gives that name, and the id is in the tooltip. While the query runs, the field is a skeleton. When the query fails, the field shows the id, and its tooltip says why. The page that renders the wizard supplies the query call, as it does for the folder browser. A text field with a limit counts what it holds. A `maxLength` counts code points, as JSON Schema does. An `x-trunk-length` names a count that the SERVICE's app provides, so the form counts and refuses text as the SERVICE does.
* Wizard choices - a field with an `enum`, or a `oneOf` of constants with titles, is a select. With both, the select shows the titles. A value that the form opens with and that is no choice, such as one that a link fills in, shows read only. The form sends nothing for it until the person chooses a listed value. A `oneOf` entry marked `readOnly` gives that value its label, and the entry's `description` is the select's tooltip while it shows.
* Wizard names and values - a field that takes free names, such as settings, is rows of a name and a value. Each name can be used once. A later row with the name of an earlier row shows an error, and so does a value with no name. The value of such a row stays out of what the form sends. The form reports the error too, so a page that waits on it holds Submit back. The rows stay as typed while another step of the wizard shows. A field that a rule hides reports no error.
* Wizard facts - a read-only field is a fact of the form: one labelled line, such as `SERVICE: notes`, in place of a greyed control. A field is read-only when its schema says `readOnly`, or when its `fixedWhenGiven` option is on and a link fills it in. A `fixedWhenGiven` field that opens empty is a field to fill in. A secret fact shows only that it is set. A Label's `factFrom` option names a read-only query that gives a fact, such as the version that a delete removes. While the query runs, the fact is a skeleton and Submit waits. When the query fails, the fact says why.
* Choices from a query - a field's `choicesFrom` option names a read-only query that lists what the field can take, such as a PROJECT's SERVICEs. Once the fields that the query reads have values, the field is a select of the rows. While the query runs, the field is a skeleton. When the query fails or lists nothing, the person types the value, and the field's explanation says why.
* Wizard tooltips - a select, a switch and a number field have the field's `description` as their tooltip. A number field's buttons say how much each one adds or takes away, and say so when the field is at its `maximum` or `minimum`. A disabled control's tooltip says why. In a desktop app's form, the system's own controls stay in the tab order while they are disabled, with the reason as their description.

## Windowing

Every app uses this package's one windowing model. The Trunk's shell uses all of it. GrimSpec's window uses it too.
The [layout](https://magicianstrunk.org/ui/reference/api/app/windowing/layout/interfaces/Layout) is a tree of every view and editor in a window. It is plain data, so a save, a restore and a test all read the same thing.

* View - one page or tool, such as a dashboard, the Binder or the Inspector. What it is never decides where it can go.
* Editor - a document open in a tab. Editors and views mix in any group, and move the same way.
* Editor group - a place with a tab bar, which holds editors and views. One tab shows at a time. The active editor group is the one with the focus.
* Tab bar - the row of tabs across the top of an editor group, with the group's own buttons at its end. In an app that has one, a button after the last tab, the +, adds a tab to the group. Each tab has a cell of its own, with a divider. A tab with a symbol shows it before its name. The chosen tab has the colour of its panel, and no line parts the two. In the group with the focus, a bar in the primary colour runs along the top of the chosen tab too. The active document's tab keeps that bar while the person works in a tool, also a tool in front of it. The chosen tab of each other group of documents has a bar in a muted colour. A window of its own marks a tool that it shows, and a document only while that is the active one. A line sets the tabs apart from the buttons, Move into New Window and Collapse to a strip. Their icons are smaller than a tab's symbol. Each one's tooltip says what it does, with its keys where the app gives them.
* Split - editor groups or splits, side by side or one over another, with a sash between each two. A split holds splits of its own, with no limit.
* Sash - the edge between two parts of a split, which resizes them.
* Strip - what a folded editor group or split leaves in its place: a bar with a button for each of its tabs.
* Drawer - a place at the window's left, right or bottom edge. Its views slide over the layout, and only one drawer is out at a time.
* A window of its own - an editor group out of the main window, with its own tab bar.

> **Note:** Coming from VS Code - the names and the ways of work are VS Code's workbench's. VS Code keeps its views in side bars and its editors in the editor area. Here a view and an editor share any group, since an app such as GrimSpec is one workspace across every part of its work. A drawer is The Trunk's own, for an outside page that slides over the work.

### The parts that draw it

* useSplitWindow - a window of editor groups and splits. It works out where each group, sash and strip goes, and folds groups to fit.
* usePanelDrag - carries a tab or a whole editor group, and drops it where it lands.
* MagiciansPanelPlace - an editor group in its place, as its strip while it is folded, or as a drawer in a narrow window.
* MagiciansPanelTabs - a tab bar. It measures its tabs with useNamesFit, useTabsOverflow, useStripSize and useScrolledPress. Its `add` slot takes the app's own + button.
* MagiciansPanelHistory - the Back and Forward buttons of a tab bar.
* MagiciansPanelControls - the Move into New Window button of a tab bar.
* MagiciansPanelCollapse - the Collapse to a strip button of a tab bar.
* MagiciansPanelStrip - the strip of a folded group or split.
* MagiciansPaneEdge - a sash in a window that useSplitWindow draws. It draws MagiciansPanelGutter, the sash itself, which a frame of your own can use.
* MagiciansPanelDrop - shows where a carried tab lands, and says what the drop does. The words stay inside the window at each edge. They name a group by the tab that stays in it, not by the one carried.
* MagiciansPoppedPlaces - draws each tab that is in a window of its own into that window. That window's page has the theme's styles, and never those of a component's own `<style>` block. So the styles of each component that a tab can show go in the theme.
* MagiciansPoppedBar - the top row of a window of its own, for a view that has no row of its own.
* MagiciansPoppedBack - the button that brings a tab back to the main window.

The functions that read and change a layout are in the same folder, `app/windowing/`. The reference gives each one.

### Names of the places

An app names the places of its first layout as VS Code names them:

* Primary Side Bar - the editor group on the left of the first layout.
* Secondary Side Bar - the editor group on the right of the first layout.
* Panel - the editor group along the bottom of the window, which a drop along the window's bottom makes.
* Editor area - the editor groups between the side bars and above the Panel.

A place keeps its name wherever the person moves it. Any other editor group takes the name of the tab it shows, such as History.

### Move a tab

A tab moves by a drag:

* Join a group - drop the tab on a group's tab bar, on its strip, or on the middle of the group. On a tab bar, a line shows where it goes among the tabs.
* Split a group - drop the tab on the outer quarter of a group's top, left, right or bottom. A new split forms there, at any depth.
* Split the window - drop the tab along the window's edge. In The Trunk's shell, a drop there goes to a drawer.
* Move a whole group - drag the empty part of a group's tab bar. The group goes where a tab would.
* Leave the window - drop the tab outside the window. It opens in a window of its own, where the app gives one, as a desktop app does. An app can keep a tab in the window, as GrimSpec keeps Settings. A whole group dropped there opens in a window of its own with all its tabs, unless one of them stays.
* The dropped tab - a tab dropped in the window becomes the active tab of its group. An app can also choose it there, as a click on its tab does. GrimSpec chooses a dropped document, so its group shows it.
* See the place first - while a tab is carried, the place where it lands shows, with words that say what the drop does. Over another window of the app's, the words show in that window. Nothing under the pointer shows a tooltip or a hover highlight.
* A thing from outside the layout - an app can take the drag of an item of a list, such as GrimSpec's binder. The place where it lands shows in the same way, and the app opens it there.
* Cancel - Escape, a drop where nothing takes the tab, or a loss of the pointer, leaves everything as it was. A drag always ends, and leaves nothing on the screen.
* Empty groups - a group with no tabs left goes. A split with one child left gives its place to that child.

A tab also moves with no drag, from its right-click menu and the Window menu:

* Split Up, Split Down, Split Left and Split Right - a new group beside the active one. An editor opens again in it, as a second editor of the same document. A view moves into it, as a view is in one place at a time.
* Move into another group - the tab goes to the next, the previous, the first or the last group, or to the group on a side.
* Move into New Window - the tab goes to a window of its own. Move into Main Window brings it back to the group it left.
* Copy into New Window - an editor opens again in a window of its own, and its tab stays.

### Several tabs

A person can choose several tabs of one bar, and then a close, a move, a pin or a drag of one acts on all of them. An app that gives a tab bar `chosen` turns this on.

* Choose - Command with a click, or Control off the Mac, adds a tab or takes it off. Shift with a click chooses every tab up to it. The bar gives a `select` event with the tab and how the click chooses. The tab that shows is always one of the chosen tabs.
* From the keyboard - Command with an arrow moves the focus along the bar and shows no tab. Command-Return and Shift-Return choose as the clicks do. Return or Space on a chosen tab ends the choice. A screen reader hears each chosen tab as selected, and how many are chosen.
* Keep the choice - `useChosenTabs` keeps it for a window. `choose` gives the tab to show, `chosenIn` gives the chosen tabs of a bar, and `actedOn` gives the tabs that an action on one tab acts on. A frame whose main process keeps the layout uses `choosing` and `chosenIn`.
* Move them - `movePanels` moves tabs to one place, in their order. `placeAlong` gives the place for a move left, right, to the start or to the end of the bar. `movePoppedAlong` moves them in a window of their own.
* Drag them - `usePanelDrag` takes `carries`, which gives the tabs that a drag of one carries.
* Copy - with Option held, or Control off the Mac, a drop lands a copy, and the tab stays. An app gives `usePanelDrag` its `copies`, which says what can be copied and makes the copy. Among the tabs of its own group, the tab moves.

### Tabs that do not fit

* Scroll - each tab is as wide as its name needs, and the tabs share the room left over. Only the chosen tab keeps room for its close button. The one of any other tab shows under the pointer, over the end of its name, and moves nothing. A tab with no symbol, such as a document's, keeps its name, and takes 6rem at least. A tab with a symbol takes 2.75rem at least. Where the names do not all fit, each tab with a symbol shows its symbol alone. A bar with more tabs than fit then scrolls sideways. The tab that shows scrolls into sight, and stays there as the bar changes size. A click that follows a press on a cut-off tab never closes the tab, since the scroll can put the close button under the pointer.
* List of tabs - while the tabs do not fit, a "..." button at the end of the bar lists every open tab of the group. A choice there shows the tab, and scrolls the bar to it. The keyboard and a screen reader reach the button and its list. An app can give the button words of its own with `list`. A tab that can't show now stays in the list, and its tooltip says why.
* A list of the app's own - a menu of the page is under any view that an app draws over the page. With `ownList`, the button gives a `list` event instead, with the button's place in the page. The app then shows its own menu, such as the system's, shows the tab that the person chooses, and calls the bar's `scrollTo` for it.
* A frame that places its tabs - an app whose own frame places each tab gives the least width to its layout, as `leastTab`. `useSplitWindow` takes it too. `leastTabOf` works it out from the tabs.
* A drag that the main process follows - `createDrag` finds a drop by the tabs as the layout puts them. An app gives it `drawn`, the tabs as the page draws them, so a drop on a scrolled bar lands where the person sees it.

### Pinned tabs

A person pins a tab to keep it at the start of its bar. The layout keeps the pins in `pinned`, so a pinned tab stays pinned in any group, and in a window of its own. A layout with no `pinned` has no pinned tabs.

* Pin and unpin - `pinTab` puts a tab after the last pinned one, and `unpinTab` puts it first among the others. A pinned tab has a pin in place of its close button. A click on the pin gives an `unpin` event. A screen reader hears "Pinned."
* Close - Delete and a middle click leave a pinned tab open. `unpinnedOf` gives the tabs that a close of several takes.
* Moves - a tab that a person moves in among the pinned tabs is pinned. A pinned tab that a person moves past the last one is no longer pinned. A move to another group with no place among its tabs keeps the pin.
* In sight - in a bar that scrolls, the pinned tabs stay in sight, and the others scroll under them. Where they leave no room for one more tab, they scroll too.
* Sizes - with `pinned` and its `size`, a pinned tab is as wide as other tabs, smaller with a part of its name, or its symbol or first letter alone.
* A row of their own - with `ownRow`, the pinned tabs stand in a row over the others, while the bar has both kinds. A drag of a tab from one row to the other pins it or unpins it.
* A frame that places its tabs - it gives its layout the same `pinned`, as `useSplitWindow` takes it, so the page under the bar leaves room for the second row.

### Preview tabs

A preview tab shows an item until the next preview takes its place. A group has at most one. Its name is in italics after an eye, and a screen reader hears "Preview." A bar that shows symbols in place of names says it in the tab's name and tooltip. A name that stands in for a title is in grey italics, with no eye.

* Open a preview - `openPreview` puts an item in the place of the group's preview, or beside the tab that shows. An item that is open already only shows.
* Keep a preview - a double click on the tab asks the app to keep it, as a normal tab, and `keepTab` does so. The app can also keep it by itself, such as on the first edit. A move of the tab keeps it too.
* From the keyboard - the double click is for the pointer alone. So an app gives a menu item and a key that keep the preview, such as Keep Open in the tab's right-click menu. The playground's Preview tabs example has both.

### Fold and size

* Fold - every editor group and every split folds to its strip with its tab bar's Collapse to a strip button. A fold of the last open part of a split folds the split. The last thing open in the window can't fold. Its button stays, disabled, and its tooltip says why.
* Strip - each tab on a strip is a button of its own, which brings the group back on that tab, at its old size. Each group of a folded split shows on its share of the split's strip, in the split's order. A group that comes back brings back each folded split round it.
* Sizes - every size is in rem, so each follows the text size. No group is drawn narrower than 10rem. A group is drawn no shorter than 10rem, or than its tab bar and its fixed rows where those need more. So an editor's footer always shows. Each group grows until the groups beside it reach their least.
* Sashes - a drag moves a sash. With the focus on it, an arrow key moves it 1rem, and Home and End move it as far as it goes. Enter folds the group that it names, and Enter again brings it back. A double-click, or the = key, gives the two parts beside it the same room.
* Cancel a drag of a sash - Escape, or a loss of the pointer, puts back the sizes and the folds of the split from before the drag. Every other change made during the drag stays, such as a tab that closed.
* Open a folded group with a drag - drag the sash beside a folded group away from it. The group opens once the drag gives it room for its least size, and then follows the pointer. Until then, nothing moves. A drag back in the same press folds it again. The arrow keys never open a folded group. They resize the open groups on each side of it.
* Too little room for a drag - in a window with no room for both groups, the group that gives the room folds to its strip, and the other opens in its place. The active editor group never folds for a drag, so there nothing moves.
* Sash names - each sash takes its name from what it resizes. Beside the active editor group, it takes the name of the other side, such as Secondary Side Bar width. Between two other groups, it names both, such as Sash between History and Proposed Changes.
* Fold to fit - a window too small for every group at its least folds groups to strips by themselves, the active editor group last. They open again as the window grows. An app can turn this off, as GrimSpec's Settings do.
* Maximize - Toggle Maximize Group gives the active editor group the whole window, and every other group folds to its strip. The same command puts them back as they were.
* Even Group Widths - shares the room evenly among the groups an app names, such as GrimSpec's groups of documents, in each split. Every other group, and a folded one, keeps its size.

> **Note:** Coming from VS Code - a fold leaves a strip with a button for each tab, as JetBrains' tool window bars do, where VS Code hides the part. So a folded group stays one click away, and the person sees what it holds. VS Code opens a hidden part once a drag passes half of its least size. Here a group opens at its least size, since no group is drawn smaller.

### Focus

* Focus a group - Focus Group 1 to Focus Group 9 moves the focus to that group, in the order the layout holds them. Focus Group Left, Right, Above and Below move it to the group on that side.
* Show or hide a place - each place has a command that shows it, or hides it to its strip: Show Primary Side Bar, Show Secondary Side Bar and Show Panel. On a Mac its menu item says Hide while the place shows.

### Lists and the groups that they open into

A list, such as GrimSpec's binder, opens what the person chooses in one editor group. By default, that is the active one.

* Tie a list - `tieList` ties a list to one group, whichever group is active, and `tiedGroup` gives that group. The layout keeps the tie. A tie names the group and not what it shows. A tie goes with its group and with its list, so a later one with the same id has none. A list with no tie opens in the active group.
* The light - MagiciansPanelLight draws a border round a group that a press on a row would change. `usePanelLight` lights it after a short rest on a row, and keeps it lit from one row to the next. It fades in, and out a little slower. With Reduce Motion on, it comes and goes with no fade. It takes no click.
* A border that stays - MagiciansPanelLight also takes a colour, a pattern and an opacity, for a border that an app keeps round a group.

### Back and Forward

An app can give each editor group a history of what the group showed. Its Back and Forward buttons come first among the group's own buttons, at the end of the tab bar.

* Where they go - each button's tooltip names the place, such as "Goes back to Install". With nowhere to go, the button is disabled, and its tooltip says why.
* The list of steps - a right-click on a button lists its steps, the nearest first. A choice there goes to that step.
* A split - the new group starts with a copy of the history of the group that it came from.

### Windows of their own

* A window of its own - it holds an editor group with its own tab bar, for one tab or several. Tabs drag into it, out of it and between such windows, in GrimSpec and in The Trunk's shell. A tab dropped back in the main window lands where it is dropped. A tab alone in its window stays there when dropped outside every window. A window closes once it holds no tab.
* Its place - its window opens again where the person left it.
* The same document in several places - in GrimSpec, a document can be open in several editor groups and windows at once, as in VS Code. Each is an editor of its own, and an edit in one shows in the others as it is made.

### Layouts

* Built-in layouts - the layouts an app comes with, the one that a window starts with first. They are always there. Nobody can delete one, or save a layout under its name. GrimSpec has four, one for each kind of work: Editor, Ingest, Compile and Review.
* The row of layouts - MagiciansLayoutRow shows an app's built-in layouts at the start of the title bar, as toggles with an icon and a name. The one in use is on. Where the names do not all fit, each shows its icon alone.
* A change of layout - in GrimSpec, each layout of a project stays as the person left it, and a change from one to another closes nothing.
* Saved layouts - in GrimSpec, Window > Layouts saves the layout under a name, and puts it back. A name is the same whatever its case, and a save under a name already there replaces it.
* Reset Layout - puts the window's layout back to how it came.
* Where they live - GrimSpec keeps each layout as a JSON file of its own in the app's own data, never in a project. In a browser, which has no files of the app's own, the browser keeps the saved layouts. GrimSpec never reads or writes Scrivener's own layouts.
* The window stays put - a layout put back changes only the groups. The window keeps its place and its size.
* After a quit - The Trunk's shell opens its layout again with the drawers away. GrimSpec opens each project in the layout that it was left in. The project's `.grimspec` keeps its layouts, in a file that git ignores.

### Narrow windows

* In GrimSpec, a window less than 64rem wide gives the whole window to the active editor group. Every other group leaves a strip on the window's edge nearest it, and slides over as a drawer, one at a time.
* The active editor group - it shows in a narrow window even where it was folded, or where the window has less room than its least size.
* Drawers - a drawer from the left or the right keeps its own width. A drawer from the top or the bottom fills the width of the window. Each leaves the thickness of one strip of the window beside it, and a click there sends the drawer away.
* Drags - a tab or a group drags only while the main window is at least 64rem wide, since the main window takes the drop. A tab in a window of its own drags at any width of that window.

### The window's own bar

* Title bar - the window moves only by its own title bar, along its top. A tab bar never moves the window, since a drag there moves a tab or a group.
* One drag rule - every app's title bar takes this package's one rule for the bars that drag a window. The controls in a bar, and whatever opens over it, take a press as their own.

## Composables and helpers

* useMagiciansUnavailable - drops each press on an `aria-disabled` control, for a page without the dashboard frame (see: Use the layer). `useMagiciansUnavailableTabs` marks the tabs of a row that can't be chosen now.
* useTooltip - says which tooltip shows, and when. MagiciansTooltip uses it.
* MagiciansTooltipBubble - draws one tooltip, for a page that decides by itself when it shows.
* useScreenLevel - the level that a dashboard keeps for itself in a plain browser.
* usePresentation - the level that the page shows now, for a page that draws itself by it.
* useScrollEdges - whether a row that scrolls sideways has more past each edge. `edgeFade` gives the style that fades those edges.
* useTreeFolds - which rows of a tree are folded. It can keep them through a reload.
* Links - `safeLink` gives a link only where a page can follow it safely. `serviceTab` names the browser tab that a SERVICE's page opens in.
* Words - `stateWord` gives a state in the person's words, `uptime` says how long something has run, and `usd` writes an amount of dollars.
* Looks - `native-look.ts` and `disabled-look.ts` give an app's own controls the look of the native controls and of a disabled control. `LAYERS` gives the order in which the toasts and the tooltip paint over the page.
* `onMac` - whether the page is on a Mac.
* Text counts - `text-counts.ts` takes the counts that a SERVICE's app gives its forms (see: "Trunk" UI, Wizard options).
* `paintsOver` - for your app's tests, in `test/painted.ts`. It says which of two open surfaces, such as a menu and the tooltip, the browser paints on top.

## Desktop apps

The folder `desktop/` has the modules for the main process of an Electron app. The app imports each one by its path, such as `@magicians/ui/desktop/context-menu.ts`. They are TypeScript, so the build of your app compiles them into its main process.

* The right-click menu, in `context-menu.ts` - `offerNativeMenus` gives every window the system's own right-click menu, with spelling suggestions, Copy Link and the editing items. On a Mac it also has Look Up and Speech. An app can add its own items. `buildMenu` builds any other native menu, and `chooseFrom` shows a list of choices at the pointer and gives the one chosen.
* The reasons in a menu, in `menu-reason.ts` - `withReason` puts why an item is off in its tooltip, and never in the menu's text. `unreasonedItems` lists each item that is off with no reason, for a test of the app's menus.
* The JSON file, in `json-file.ts` - `jsonFile` keeps a value in a file, such as where the windows were. A crash or a full disk never leaves half a file. When saves overlap, the newest lands last.
* The layout files, in `layout-files.ts` - `layoutFiles` keeps each saved layout as a file of its own in a folder. `namedFiles` does so for any other thing with a name.
* The windows of their own, in `popped-window.ts` - `poppedOptions` gives the options that such a window opens with, and `placedOver` gives its first place. `onScreen` gives its last place, if that place still shows on a screen. `followPopped` follows the window until it closes, and closes it with the window that it came from.
* The window's colours, in `window-colours.ts` - the background of a page and of the frame, light or dark. A window shows it before its page paints.
* The first paint, in `window-paint.ts` - `unpainted` opens a window hidden, in its page's colour. `showWhenPainted` shows it once the page has painted, or after 2 seconds.
* [sizeText](https://magicianstrunk.org/ui/reference/api/desktop/text-size/functions/sizeText), in `text-size.ts` - the text size of a desktop window. It takes a page and a scale, such as 1.25, and scales the size that the theme gives the page's root. At a scale of 1, the page keeps that size. An app calls it for each page of the window's frame, and for each panel. A page that loads again takes its size again, as soon as its document is there. A scale that is not a finite number above 0 is an error. The page's zoom stays as it is. `remAt` gives the size of one rem at a scale, in pixels, for an app that places views by the pixel.

## License

Apache-2.0. See [LICENSE](https://github.com/Magicians-Trunk/ui/blob/main/LICENSE).
