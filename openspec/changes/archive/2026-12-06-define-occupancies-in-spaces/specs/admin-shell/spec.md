## ADDED Requirements

### Requirement: Occupancies in the space detail
The web application SHALL show, in the detail of a space that is neither common nor the root and to users who can read access on the whole site, the groups that occupy that space, each identified by its occupied spaces and its holder, with its members and validity.

#### Scenario: Occupancies of a unit
- **WHEN** an administrator opens unit 5B, occupied by the group of García that also occupies parking 12
- **THEN** the detail shows that group as "5B, Cochera 12 · García, Laura" with its members

#### Scenario: Common space
- **WHEN** an administrator opens the party room, a common space
- **THEN** the detail does not show the occupancies section

#### Scenario: Read-only users
- **WHEN** a guard opens unit 5B
- **THEN** the application shows its occupancies without actions to change them

### Requirement: Occupancy management from the space
The web application SHALL let users who can manage access, from the detail of a space, add a new group with its holder, assign a group of the site that already exists, remove a group from the space, and manage a group (members and roles, holder transfer, delegations, other occupied spaces and the permissions of the whole group) without leaving the space.

#### Scenario: New occupancy
- **WHEN** an administrator adds an occupancy to 5B choosing García as holder
- **THEN** the detail of 5B shows the new occupancy without reloading the page

#### Scenario: Assign an existing occupancy
- **WHEN** an administrator opens parking 12 and assigns the occupancy of 5B
- **THEN** parking 12 shows that occupancy, and the occupancy lists both spaces

#### Scenario: Remove the last space
- **WHEN** an administrator removes from 5B an occupancy that occupies no other space
- **THEN** the confirmation says that the occupancy will be deleted with its members, and after confirming it no longer appears

#### Scenario: Manage from the space
- **WHEN** an administrator transfers the holder of an occupancy from the detail of 5B and confirms
- **THEN** the occupancy shows the new holder without leaving the spaces section

## MODIFIED Requirements

### Requirement: Groups in the person record
The web application SHALL show, in the details of a subject, the groups the subject belongs to with its role in each, each identified by its occupied spaces and its holder and linked to the detail of its first space.

#### Scenario: Groups of a person
- **WHEN** an administrator opens a subject who is the holder of the occupancy of 5B and a member of the occupancy of office 3
- **THEN** the details show both occupancies by their spaces with the roles holder and member, each linked to its space

### Requirement: Occupancy and permissions naming
The web application SHALL call a group "ocupación" and its link to a space "espacio ocupado" in every text, SHALL call the access section "Permisos" and serve it at `permisos` inside a site, SHALL NOT show the word "grupo", and SHALL redirect the old addresses of the occupancies section (`ocupaciones?ocupacion=X` and `grupos?grupo=X`) to the detail of the first space of that occupancy with the occupancy open. Identifiers of the API SHALL NOT change.

#### Scenario: Section names
- **WHEN** an administrator looks at the sections of a site
- **THEN** there is a section called "Permisos" at the address ending in `permisos`, and there is no occupancies section

#### Scenario: Old addresses
- **WHEN** a user opens a saved address of a site ending in `ocupaciones?ocupacion=X`, `grupos?grupo=X` or `accesos`
- **THEN** the application shows the detail of the first space of the occupancy X with that occupancy open, or the permissions section

#### Scenario: Grant origin
- **WHEN** an administrator looks at a grant given by an occupancy
- **THEN** its origin reads "Por la ocupación"

#### Scenario: Catalog without the old name
- **WHEN** the verification of the web application runs
- **THEN** it fails if a text of the Spanish catalog contains the word "grupo"

## REMOVED Requirements

### Requirement: Groups screen
**Reason**: Occupancies are defined in the space (D-47): the separate section, with name and kind, is no longer needed.
**Migration**: The group detail (members and roles, holder transfer, delegations, occupied spaces and permissions of the whole group) moves to `Occupancies in the space detail`; old addresses are redirected to the space.
