## MODIFIED Requirements

### Requirement: Sites screen
The web application SHALL let users list the sites of the active organization they can see, let users with permission to manage sites create and modify them, and let users with permission to manage sites in the whole organization delete a site after confirming, showing the message of the server when the site is not empty.

#### Scenario: List sites
- **WHEN** a user with permission to read sites opens the sites section
- **THEN** the application lists the visible sites with their name and time zone

#### Scenario: Create a site
- **WHEN** an administrator creates a site with a valid name and time zone
- **THEN** the site appears in the list without reloading the page

#### Scenario: Read-only users
- **WHEN** a user without permission to manage sites opens the sites section
- **THEN** the application shows no action to create, modify or delete sites

#### Scenario: Invalid site
- **WHEN** an administrator creates a site with an empty name
- **THEN** the form shows the server's message next to the name field

#### Scenario: Delete an empty site
- **WHEN** an administrator with organization scope deletes an empty site and confirms
- **THEN** the site disappears from the list without reloading the page, and nothing is deleted if the administrator cancels

#### Scenario: Site that is not empty
- **WHEN** an administrator deletes a site that has spaces or devices and confirms
- **THEN** the confirmation shows the message of the server and the site stays in the list

#### Scenario: Manager scoped to a site
- **WHEN** a user who can manage only one site opens the sites section
- **THEN** the application offers to modify that site and offers no action to delete it

### Requirement: Space tree screen
The web application SHALL show the spaces of the chosen site as a tree that starts at the root space of the site and can be expanded and collapsed and filtered by name, SHALL show for the chosen space its details, the access points that lead to it and its access path from outside in order, and SHALL let users with permission to manage spaces add child spaces, modify and delete spaces, offering each action only on the spaces the user can manage. The application SHALL NOT offer to create a root space, to rename the root or to delete it.

#### Scenario: Show the tree
- **WHEN** a user with permission to read spaces opens a site whose spaces are a building with floors and units
- **THEN** the application shows the site at the top, the building under it, its floors under the building and the units under each floor, each one with the name of its type

#### Scenario: Filter by name
- **WHEN** a user writes part of the name of a unit in the filter
- **THEN** the tree shows that unit and the spaces that contain it, and hides the others

#### Scenario: Details and access path
- **WHEN** a user chooses a unit
- **THEN** the application shows its type, whether it is a common area, the access points that lead to it, and the access points of its access path from outside to the unit in order

#### Scenario: Site without spaces
- **WHEN** an administrator opens a site that has only its root space
- **THEN** the application shows the root and offers to add a space under it, without offering to create a root

#### Scenario: Root space actions
- **WHEN** an administrator chooses the root space
- **THEN** the application offers to add a child space and to change whether it is a common area, shows its name as changed from the site, and offers neither to rename it nor to delete it

#### Scenario: Add a child space
- **WHEN** an administrator adds a floor under a building with a valid name
- **THEN** the floor appears under the building without reloading the page

#### Scenario: Conflict from the server
- **WHEN** an administrator adds a space with the name of one of its siblings
- **THEN** the form shows the message of the server and keeps the data entered

#### Scenario: Delete with confirmation
- **WHEN** an administrator deletes a leaf space and confirms
- **THEN** the space disappears from the tree, and nothing is deleted if the administrator cancels

#### Scenario: Space that cannot be deleted
- **WHEN** an administrator deletes a space that has children or access points
- **THEN** the application shows the message of the server and the space stays in the tree

#### Scenario: Site without a root
- **WHEN** a user opens a site whose root space is missing
- **THEN** the application says that the site has no space tree yet and offers no action to create spaces

#### Scenario: Read-only users
- **WHEN** a guard opens the spaces and access points section
- **THEN** the application shows the tree, the details and the access paths without any action to create, modify or delete

#### Scenario: Manager scoped to a space
- **WHEN** a user who can manage spaces only in building A opens the site
- **THEN** the application shows the whole tree of the site and offers to modify and add spaces only inside building A
