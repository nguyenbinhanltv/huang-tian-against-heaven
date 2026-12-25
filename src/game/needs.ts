/** What each land further on cannot stand without, by the names of the asset manifest. The menu waits for everything that is not here, and the build asks for that in the page itself. */
export const NEEDS = { dell: ['treasures', 'dell', 'carving', 'captain'], peak: ['peak'], altar: ['altar'], wall: ['wall'], ledge: ['ledge', 'strata', 'beast'], court: ['court', 'cloud', 'elder'], pavilion: ['pavilion'], marsh: ['marsh'] } as const;
export const LATER: ReadonlySet<string> = new Set(Object.values(NEEDS).flat());
