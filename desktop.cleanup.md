- the main.tsx have so many logic, is it possible to extract then such that the main just imports and use them leaving it clean
- i need a dedicated router.tsx file to handle app routing instead of having it in the app.tsx
- for the tauri-store.adapter.ts, is it possible to clean it up, not change how it works but work on using less code for the same outcome
- is there a way to have a centralise config service for accessing envs for the desktop, because i see some files just call it directly and use fallback value that might not be approuved. (no fallback value should be used)

- then for some of the functions that could be reused or used by others, extract then. we will create a shared folder for that
- also, we have a constant folder, so anything related that holds constants from the desktop be it color them or other stuffs should b extracted from the files and sent to the constants. if there is a need to create a constant folder and expand it so we can further devide into smaller related categories, please do
- all enums should be sent to the constant folder. anywhere that you see a choise between a set of values is needed like having ` PeriodMode = 'all' | 'year' | 'month';` extract it as an enum and save it in an enum file in the constant folder 
- all constants in the desktop whatever it may be should be sent to the constant file in the constant value



- i want us to work on the splitting and the cleanup of some of the components from the global component folder. first, ui logic and ts logic should never leave together. seperate them.
- we have to make sure each file does not go beyond 600+ lines

- filter toolbar, stats overview, table view, modals, forms, dialogs(like delete activity), card view, and soo many other components in common but each of them has to build it's seperate own. what i want you to do is to analyse and bring out all of those components or type of components used by 2 or more features, then come up with a single reusale component that will fit all the different use cases and reduce the amount of repitition

- i also noticed that many of the screens that display have query but they each build thier own filtering logic. we need to centralise all this. one filtering logic that can fit all the possible use cases


- also, for some of the screens, there is a reapeated pattern with the toolbar, header(where the page name and description is and others), you can extract that and make a component with it
- there are also stuffs like the multiview content, many have it but they buid it themselves from scratch. extract into one that answers to all and reuse
- we also have reapeating components like tabs, buttons and such that are in many places but are alway build by the files needing it. this should be extracted
- there are still some components that use raw text and won't get translated when the time comes
- 

- there are some components or ts logic that make use of date logic, first analyse all such components, we need to extract them and create a global file for date handling that will answer all usecases for the desktop  