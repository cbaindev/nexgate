## ADDED Requirements

### Requirement: Space deletion with its contents
The system SHALL let a caller who holds the administrator role with the scope of the organization or of the site of a space delete that space with its contents, in one transaction: its descendants, the access points that give access to them, their grants and authorizations, their occupied space links and reservations, and the role assignments and pending invitations with those scopes. The root SHALL NOT be deleted this way.

#### Scenario: Delete a car park with its contents
- **WHEN** an administrator of the organization deletes with its contents the car park, which has a gate, a first basement with parking 1 and a grant of a mechanic to parking 1
- **THEN** the system responds with HTTP 204, and the car park, the gate, the basement, parking 1 and the grant no longer exist

#### Scenario: Administrator of the site
- **WHEN** an administrator with the scope of the site of the space deletes it with its contents
- **THEN** the system responds with HTTP 204 and the space and its contents no longer exist

#### Scenario: Without the administrator role
- **WHEN** a caller who can manage spaces but holds no administrator role with the scope of the organization or the site, or holds it only with the scope of a space, deletes a space with its contents
- **THEN** the system responds with HTTP 403 and nothing changes

#### Scenario: Occupancy left without spaces
- **WHEN** an administrator deletes with its contents a space that is the only space occupied by an occupancy
- **THEN** that occupancy no longer exists and its members lose the access it gave them

#### Scenario: Nothing is deleted when a step fails
- **WHEN** a step of the deletion fails
- **THEN** the system responds with an error and the space and all its contents are kept

#### Scenario: Root
- **WHEN** an administrator deletes the root of a site with its contents
- **THEN** the system responds with HTTP 409 with the error code for the root and nothing changes

#### Scenario: Space of another organization
- **WHEN** an administrator deletes with its contents a space of another organization
- **THEN** the system responds with HTTP 404, the same response as for one that does not exist, and nothing changes

### Requirement: What a deletion with contents keeps
The system SHALL, when it deletes a space with its contents, unassign the devices of the deleted access points and keep them in the site, keep the access events, and make every kept access point that was entered from a deleted space be entered from the parent of the deleted space.

#### Scenario: Devices are kept
- **WHEN** an administrator deletes with its contents a space whose access point is controlled by a device
- **THEN** the device still exists in the site without an access point, and the access events of that access point are kept

#### Scenario: Access point entered from a deleted space
- **WHEN** an administrator deletes with its contents building A, and the elevator that gives access to the roof terrace of the root is entered from building A
- **THEN** the elevator is kept and is entered from the root

### Requirement: Deletion preview
The system SHALL answer, to a caller who may delete a space with its contents, how many spaces, access points, grants, authorizations, affected and removed occupancies, reservations, role assignments, pending invitations and devices the deletion of that space would affect, without personal data and without changing anything.

#### Scenario: Preview of the car park
- **WHEN** an administrator asks for the deletion preview of the car park with a gate, a basement, parking 1 and a grant to parking 1
- **THEN** the system answers 3 spaces, 1 access point, 1 grant and zeros for the rest, and nothing is deleted

#### Scenario: Preview without the administrator role
- **WHEN** a caller without the administrator role with the scope of the organization or the site asks for a deletion preview
- **THEN** the system responds with HTTP 403

## MODIFIED Requirements

### Requirement: Space deletion
The system SHALL allow deleting a space without its contents only when it is not the root of its site, has no child spaces, no access point gives access to it or is entered from it, no role assignment or pending invitation has it as scope, and no grant has it as target. The root space SHALL be deleted only together with its site. Deleting a space with its contents follows its own requirement.

#### Scenario: Delete a leaf space
- **WHEN** a caller with permission to manage spaces deletes a space without children and without related access points, role assignments, pending invitations or grants
- **THEN** the system responds with HTTP 204 and the space no longer exists

#### Scenario: Delete the root
- **WHEN** a caller with permission to manage spaces deletes the root space of a site, even one without children
- **THEN** the system responds with HTTP 409, a problem details document with a stable error code that is different from the one for a space in use, and the root is kept

#### Scenario: Delete a space with children or access points
- **WHEN** a caller deletes without its contents a space that has child spaces or related access points
- **THEN** the system responds with HTTP 409, a problem details document with a stable error code, and the space is kept

#### Scenario: Delete a space used as a role scope
- **WHEN** a caller deletes without its contents a space that is the scope of a role assignment, valid or not, or of an invitation that is neither accepted nor expired
- **THEN** the system responds with HTTP 409, the same problem details document as for a space with children, and the space is kept

#### Scenario: Delete a space after its role scope is revoked
- **WHEN** the only role assignment with the scope of a leaf space is revoked and a caller deletes that space
- **THEN** the system responds with HTTP 204

#### Scenario: Delete a space targeted by a grant
- **WHEN** a caller deletes without its contents a space that is the target of a grant, ended or not
- **THEN** the system responds with HTTP 409, the same problem details document as for a space with children, and the space is kept
