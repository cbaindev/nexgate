## MODIFIED Requirements

### Requirement: Groups of a site
The system SHALL let callers with permission to manage access create a group in a site of the active organization with its holder and a first occupied space of that site, with an optional validity, and SHALL let callers with permission to read access list and read the groups of a site. A group SHALL have no name and no kind. A group SHALL always occupy at least one space and SHALL cease to exist when its last occupied space is removed.

#### Scenario: Create a group
- **WHEN** an administrator creates a group in unit 5B with García as holder
- **THEN** the system responds with HTTP 201 and the group with its holder and 5B as occupied space, without name or kind

#### Scenario: Duplicate name in the site
- **WHEN** an administrator creates a second group in the same site with the same holder
- **THEN** the system creates it, since groups have no name to repeat

#### Scenario: Space of another site
- **WHEN** an administrator creates a group with a space of another site, of another organization or that does not exist
- **THEN** the system responds with HTTP 400, the same response in all cases

#### Scenario: Group of another organization
- **WHEN** a caller reads or modifies a group of another organization or that does not exist
- **THEN** the system responds with HTTP 404, the same response in both cases

### Requirement: Occupied spaces
The system SHALL let a group occupy one or more spaces of its site, each with an optional validity, SHALL let a space be occupied by more than one group, SHALL accept only spaces that are neither common nor the root of the site, and SHALL NOT let a space that a group occupies be deleted. Removing the last occupied space of a group SHALL delete the group with its members and delegations, unless the group is in use.

#### Scenario: Occupy a unit
- **WHEN** an administrator adds parking 12 to the group that occupies unit 5B
- **THEN** the group lists 5B and parking 12 among its spaces

#### Scenario: Two groups in one space
- **WHEN** an administrator creates a second group in unit 5B
- **THEN** 5B is occupied by both groups

#### Scenario: Common space
- **WHEN** an administrator adds the party room, a common space, or the root of the site as a space occupied by a group
- **THEN** the system responds with HTTP 400 and nothing changes

#### Scenario: Remove the last space
- **WHEN** an administrator removes the only space occupied by a group without reservations
- **THEN** the group no longer exists, and its members lose the access that the group gave them

#### Scenario: Last space of a group in use
- **WHEN** an administrator removes the only space occupied by a group that has reservations
- **THEN** the system responds with HTTP 409 and the group and its space are kept

#### Scenario: Delete an occupied space
- **WHEN** a caller deletes a space that a group occupies
- **THEN** the system responds with HTTP 409 and the space is kept
