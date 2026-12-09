## MODIFIED Requirements

### Requirement: Space tree screen
The web application SHALL show the spaces of the chosen site as a tree that starts at its root and can be expanded, collapsed and filtered by name, with each access point shown under the space it leads to, SHALL show for the chosen space its details, the access points that lead to it and its access path, and SHALL let users who can manage spaces add, modify and delete spaces only where they can manage them. It SHALL NOT offer to create, rename or delete the root.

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
- **THEN** the application shows the root and offers to add a space or an access point under it, without offering to create a root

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
- **WHEN** a guard opens the spaces section
- **THEN** the application shows the tree with its access points, the details and the access paths without any action to create, modify or delete

#### Scenario: Manager scoped to a space
- **WHEN** a user who can manage spaces only in building A opens the site
- **THEN** the application shows the whole tree of the site and offers to modify and add spaces only inside building A

## ADDED Requirements

### Requirement: Access points in the space tree
The web application SHALL show each access point of the site in the space tree under the space it leads to, found by the name filter, and SHALL show for a chosen access point its type, the space it leads to, the space it is entered from or that it is entered from outside, and its fail mode explained in words. It SHALL let users who can manage the target space modify and delete it, and SHALL NOT show a separate access points tab.

#### Scenario: Door under its space
- **WHEN** a user opens a site where the door of unit 5B leads to 5B from the hallway of floor 5
- **THEN** the tree shows that door under 5B, and choosing it shows that it leads to 5B from the hallway and its fail mode

#### Scenario: Entrance of the site
- **WHEN** an access point leads to the root of the site from outside
- **THEN** the tree shows it under the root and its details say that it is entered from outside

#### Scenario: Filter finds a door
- **WHEN** a user writes part of the name of a door in the filter
- **THEN** the tree shows that door and the spaces that contain it

#### Scenario: Access point that cannot be deleted
- **WHEN** an administrator deletes an access point controlled by a device and confirms
- **THEN** the application shows the message of the server and the access point stays in the tree

#### Scenario: Old address of the doors tab
- **WHEN** a user opens a saved address of the spaces section with the doors tab chosen
- **THEN** the application shows the spaces section with its tree

#### Scenario: Read-only users
- **WHEN** a guard chooses an access point in the tree
- **THEN** the application shows its details without any action to modify or delete

### Requirement: One catalog of space and door types
The web application SHALL offer, when adding inside a space, a single list with the types of space and the types of access point, grouped, and SHALL ask, for an access point, its name, the space it is entered from (optional) and its fail mode with no value chosen beforehand, leading to the space where it is added.

#### Scenario: Add a door inside a unit
- **WHEN** an administrator adds inside unit 5B the type door, with a name, the hallway as origin and fail-secure mode
- **THEN** the door appears under 5B in the tree without reloading the page

#### Scenario: Add a space with the same list
- **WHEN** an administrator adds inside a building the type floor
- **THEN** the form asks only for the data of a space and the floor appears under the building

#### Scenario: Fail mode is required
- **WHEN** an administrator chooses a door type in the list
- **THEN** no fail mode is chosen beforehand, and the form explains what happens to the door without power in each mode

## REMOVED Requirements

### Requirement: Access points screen
**Reason**: Access points are shown and added in the space tree (D-48), not in a separate tab.
**Migration**: The behavior moves to `Access points in the space tree` and `One catalog of space and door types`; saved addresses of the doors tab open the spaces section.
