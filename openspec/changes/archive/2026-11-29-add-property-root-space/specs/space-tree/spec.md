## MODIFIED Requirements

### Requirement: Space creation
The system SHALL allow creating spaces inside a site of the active organization, forming one tree per site whose root space is created, renamed and deleted only together with its site. Every space created through the spaces operations SHALL have a parent in the same site and one of the types building, floor, unit, common area, parking, lot or zone. Each space SHALL have a name of 1 to 200 characters that is unique among its siblings ignoring case, a flag that marks it as common, and SHALL be at most 10 levels below the root.

#### Scenario: Create the root space
- **WHEN** a caller creates a site
- **THEN** the site has a root space of the site type with the name of the site, without a parent and with depth 0, created without any spaces operation

#### Scenario: Create a child space
- **WHEN** a caller creates a space of the building type whose parent is the root of the same site
- **THEN** the system responds with HTTP 201, the parent identifier and depth 1

#### Scenario: Second root in a site
- **WHEN** a caller creates a space without a parent, of any type
- **THEN** the system responds with HTTP 400, a problem details document that lists the parent field, and no space is created

#### Scenario: Space without a parent that is not the site type
- **WHEN** a caller creates a space with a parent and the site type
- **THEN** the system responds with HTTP 400 and a problem details document that lists the type field

#### Scenario: Parent in another site or that does not exist
- **WHEN** a caller creates a space whose parent belongs to another site, to another organization or does not exist
- **THEN** the system responds with HTTP 400, the same response in all cases, with a problem details document that lists the parent field

#### Scenario: Duplicate name among siblings
- **WHEN** a caller creates or renames a space with a name already used by a sibling, ignoring case
- **THEN** the system responds with HTTP 409 and a problem details document with a stable error code, and nothing changes

#### Scenario: Same name under different parents
- **WHEN** a caller creates a space named "Piso 1" under building A and another named "Piso 1" under building B
- **THEN** both spaces are created

#### Scenario: Tree too deep
- **WHEN** a caller creates a space whose depth would exceed 10
- **THEN** the system responds with HTTP 400 and a problem details document that lists the parent field

#### Scenario: Invalid name or type
- **WHEN** a caller creates a space with an empty name, a name longer than 200 characters or a type outside the allowed values
- **THEN** the system responds with HTTP 400 and a problem details document that lists the invalid fields

#### Scenario: Site of another organization or that does not exist
- **WHEN** a caller creates a space in a site that belongs to another organization or does not exist
- **THEN** the system responds with HTTP 404, the same response in both cases, and no space is created

### Requirement: Space listing and details
The system SHALL list the spaces of a site of the active organization in tree order, where every space appears after its parent and siblings are ordered by name, and SHALL return the details of a single space.

#### Scenario: List the spaces of a site
- **WHEN** a caller with permission to read spaces lists the spaces of a site
- **THEN** the system responds with HTTP 200 and all the spaces of that site, each with its parent and depth, in tree order, starting with the root

#### Scenario: Site without spaces
- **WHEN** a caller lists the spaces of a site that was just created
- **THEN** the system responds with HTTP 200 and only the root space

#### Scenario: Read a space
- **WHEN** a caller with permission to read spaces requests a space of a visible site
- **THEN** the system responds with HTTP 200 and the space details

#### Scenario: Read a space of another organization
- **WHEN** a caller requests a space that belongs to another organization
- **THEN** the system responds with HTTP 404, the same response as for a space that does not exist

### Requirement: Space modification
The system SHALL allow changing the name, the type and the common flag of a space, keeping the rules of creation, and SHALL NOT allow changing its site or its parent. Of the root space, only the common flag SHALL be changeable through the spaces operations: its name is the name of its site and its type is always site.

#### Scenario: Rename a space
- **WHEN** a caller with permission to manage spaces changes the name and the common flag of a space that is not the root
- **THEN** the system responds with HTTP 200 and the updated space

#### Scenario: Change the common flag of the root
- **WHEN** a caller with permission to manage spaces marks the root space as common and keeps its name and type
- **THEN** the system responds with HTTP 200 and the root is marked as common

#### Scenario: Rename the root
- **WHEN** a caller changes the name of the root space
- **THEN** the system responds with HTTP 400, a problem details document that lists the name field and says that the name is changed from the site, and the root keeps its name

#### Scenario: Change the type of the root
- **WHEN** a caller changes the type of the root space to a type other than site, or the type of a non-root space to site
- **THEN** the system responds with HTTP 400 and a problem details document that lists the type field

### Requirement: Space deletion
The system SHALL allow deleting a space only when it is not the root of its site, has no child spaces, no access point gives access to it or is entered from it, no role assignment or pending invitation has it as scope, and no grant has it as target. The root space SHALL be deleted only together with its site.

#### Scenario: Delete a leaf space
- **WHEN** a caller with permission to manage spaces deletes a space without children and without related access points, role assignments, pending invitations or grants
- **THEN** the system responds with HTTP 204 and the space no longer exists

#### Scenario: Delete the root
- **WHEN** a caller with permission to manage spaces deletes the root space of a site, even one without children
- **THEN** the system responds with HTTP 409, a problem details document with a stable error code that is different from the one for a space in use, and the root is kept

#### Scenario: Delete a space with children or access points
- **WHEN** a caller deletes a space that has child spaces or related access points
- **THEN** the system responds with HTTP 409, a problem details document with a stable error code, and the space is kept

#### Scenario: Delete a space used as a role scope
- **WHEN** a caller deletes a space that is the scope of a role assignment, valid or not, or of an invitation that is neither accepted nor expired
- **THEN** the system responds with HTTP 409, the same problem details document as for a space with children, and the space is kept

#### Scenario: Delete a space after its role scope is revoked
- **WHEN** the only role assignment with the scope of a leaf space is revoked and a caller deletes that space
- **THEN** the system responds with HTTP 204

#### Scenario: Delete a space targeted by a grant
- **WHEN** a caller deletes a space that is the target of a grant, ended or not
- **THEN** the system responds with HTTP 409, the same problem details document as for a space with children, and the space is kept
