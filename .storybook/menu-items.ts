/** Two groups, a submenu, and an item that can't be chosen now, with its reason. */
export const menuItems = [
  [
    { label: 'Open', icon: 'i-lucide-file-text', title: 'Opens the document in a tab' },
    {
      label: 'Move to',
      icon: 'i-lucide-folder-input',
      title: 'Moves the document to another folder',
      children: [
        { label: 'Drafts', title: 'Moves the document to Drafts' },
        { label: 'Research', title: 'Moves the document to Research' },
      ],
    },
  ],
  [
    {
      label: 'Delete',
      icon: 'i-lucide-trash-2',
      disabled: true,
      title: 'The document is open in another window.',
    },
  ],
];
