## MODIFIED Requirements

### Requirement: Occupied spaces
The system SHALL let a group occupy one or more spaces of its site, each with an optional validity, SHALL let a space be occupied by more than one group, SHALL accept only spaces that are neither common nor the root of the site, and SHALL NOT let a space that a group occupies be deleted without its contents; deleting it with its contents removes it from the group. Removing the last occupied space of a group SHALL delete the group with its members and delegations, unless the group is in use.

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
- **WHEN** a caller deletes without its contents a space that a group occupies
- **THEN** the system responds with HTTP 409 and the space is kept

#### Scenario: Delete an occupied space with its contents
- **WHEN** an administrator deletes with its contents parking 12, occupied by the group of 5B together with 5B
- **THEN** the group keeps 5B and no longer lists parking 12
