# groups Specification

## Purpose
Ocupaciones de cada propiedad (la Unidad de D-06; "Ocupación" en la interfaz, D-45): titular, co-titular e integrantes con vigencia, espacios ocupados que dan acceso a sus integrantes, delegación de la gestión y quién gestiona y ve toda la ocupación (D-42).

## Requirements

### Requirement: Groups of a site
The system SHALL let callers with permission to manage access create, rename and delete groups in a site of the active organization, each with a name unique in the site ignoring case and a kind, household or office, and SHALL let callers with permission to read access list and read them. A group SHALL be deleted only when it has no members, occupancies or delegations.

#### Scenario: Create a group
- **WHEN** an administrator creates the household group "Familia García" in a site with its holder
- **THEN** the system responds with HTTP 201, the group with its name, kind and holder

#### Scenario: Duplicate name in the site
- **WHEN** an administrator creates a group with the name of another group of the same site, ignoring case
- **THEN** the system responds with HTTP 409 and a problem details document with a stable error code

#### Scenario: Group of another organization
- **WHEN** a caller reads, modifies or deletes a group of another organization or that does not exist
- **THEN** the system responds with HTTP 404, the same response in both cases

### Requirement: Members and roles
The system SHALL keep the members of a group as subjects of the same site, each with a role (holder, co-holder or member) and an optional validity, SHALL require exactly one current holder and at most one co-holder, and SHALL let a subject belong to more than one group.

#### Scenario: Add a member
- **WHEN** an administrator adds a subject of the site to a group as a member
- **THEN** the system responds with HTTP 201 and the member with its role and validity

#### Scenario: Second co-holder
- **WHEN** an administrator gives the co-holder role to a member of a group that already has a co-holder
- **THEN** the system responds with HTTP 409 and nothing changes

#### Scenario: Transfer the holder role
- **WHEN** an administrator transfers the holder role of a group to another member
- **THEN** the new member is the holder, the previous holder stays as a member, and the group never has zero or two holders

#### Scenario: Remove the holder
- **WHEN** an administrator removes the current holder without transferring the role
- **THEN** the system responds with HTTP 409 and the holder stays

#### Scenario: Subject of another site
- **WHEN** an administrator adds a subject of another site, of another organization or that does not exist
- **THEN** the system responds with HTTP 400, the same response in all cases

### Requirement: Occupied spaces
The system SHALL let a group occupy one or more spaces of its site with an optional validity, and SHALL NOT let a space that a group occupies be deleted.

#### Scenario: Occupy a unit
- **WHEN** an administrator adds unit 5B as a space occupied by a group
- **THEN** the group lists 5B among its spaces

#### Scenario: Delete an occupied space
- **WHEN** a caller deletes a space that a group occupies
- **THEN** the system responds with HTTP 409 and the space is kept

### Requirement: Delegated management
The system SHALL let the holder or the co-holder delegate the management of the permissions of the group to another member with an optional validity, SHALL let them revoke it, and SHALL end a delegation when the membership of the delegate ends. The system SHALL answer who can manage a group at an instant: the holder, the co-holder and the delegates in force; and who can see the permissions of the whole group: only the holder and the co-holder.

#### Scenario: Delegate management
- **WHEN** the holder delegates management to a member until a date
- **THEN** the managers of the group include that member until that date

#### Scenario: Revoke a delegation
- **WHEN** a delegation is revoked
- **THEN** the delegate no longer appears among the managers

#### Scenario: Delegates do not see the whole group
- **WHEN** the system answers who can see the permissions of the whole group
- **THEN** it answers only the holder and the co-holder, not the delegates

#### Scenario: Delegation to the holder
- **WHEN** someone delegates management to the holder or the co-holder
- **THEN** the system responds with HTTP 400, since they already manage the group

### Requirement: Permissions of the whole group
The system SHALL list, for a group, the grants in force of all its current members, manual and from occupancy, each with its member, to callers with permission to read access on the whole site.

#### Scenario: Permissions of the group
- **WHEN** an administrator asks for the permissions of a group whose holder has an occupancy grant and whose member has a manual grant to the pool
- **THEN** the list has both grants, each with its member and origin

### Requirement: Groups keep sites, spaces and subjects in use
The system SHALL treat a site with groups as not empty, and SHALL NOT delete a subject that is a member of a group until it is removed from the group.

#### Scenario: Delete a member subject
- **WHEN** a caller deletes a subject that is a member of a group
- **THEN** the system responds with HTTP 409 and the subject is kept

#### Scenario: Delete a site with groups
- **WHEN** an administrator deletes a site that has a group
- **THEN** the system responds with HTTP 409 and a message that mentions groups
