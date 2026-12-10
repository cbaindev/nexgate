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
- **WHEN** a user who manages spaces without the administrator role of the organization or the site deletes a space that has children or access points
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

### Requirement: Space deletion warning
The web application SHALL show, when an administrator of the organization or of the site deletes a space that is not empty, a warning with what the deletion removes according to the deletion preview, SHALL enable the deletion only after the administrator types the name of the space, and SHALL then delete the space with its contents.

#### Scenario: Warning with the contents
- **WHEN** an administrator deletes the car park, which has a gate, a basement, parking 1 and a grant
- **THEN** the dialog warns that 3 spaces, 1 door and 1 permission will be deleted, that devices are unassigned and events are kept, and that this cannot be undone

#### Scenario: Confirm by typing the name
- **WHEN** the administrator types a name different from "Estacionamiento"
- **THEN** the delete button stays disabled, and typing "Estacionamiento" enables it

#### Scenario: Branch removed from the tree
- **WHEN** the administrator confirms
- **THEN** the car park and everything inside it disappear from the tree without reloading, and its parent is chosen

#### Scenario: Empty space
- **WHEN** an administrator deletes a leaf space without access points or permissions
- **THEN** the application asks for the simple confirmation, as before
