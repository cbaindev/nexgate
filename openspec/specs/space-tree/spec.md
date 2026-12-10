# space-tree Specification

## Purpose
Árbol físico de espacios de cada propiedad (D-06): raíz de tipo propiedad, tipos, nombres únicos entre hermanos, profundidad máxima, modificación y eliminación, con permisos por alcance de propiedad y aislamiento por organización.

## Requirements

### Requirement: Space creation
The system SHALL allow creating spaces inside a site of the active organization, forming one tree per site whose root is created, renamed and deleted only with its site. Every other space SHALL have a parent in the same site, a type among building, floor, unit, common area, car park, parking, lot or zone, a name of 1 to 200 characters unique among its siblings ignoring case, a common flag, and SHALL be at most 10 levels below the root.

#### Scenario: Create the root space
- **WHEN** a caller creates a site
- **THEN** the site has a root space of the site type with the name of the site, without a parent and with depth 0, created without any spaces operation

#### Scenario: Create a child space
- **WHEN** a caller creates a space of the building type whose parent is the root of the same site
- **THEN** the system responds with HTTP 201, the parent identifier and depth 1

#### Scenario: Car park with levels and parkings
- **WHEN** a caller creates under the root a space of the car park type, under it a floor and under the floor a space of the parking type
- **THEN** the three spaces are created, each under the previous one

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
The system SHALL list the spaces of a site of the active organization in tree order, where every space appears after its parent and siblings are ordered by the weight of their category, then by position with spaces without position last, then by name, and SHALL return the details of a single space, with its category, position and weight.

#### Scenario: List the spaces of a site
- **WHEN** a caller with permission to read spaces lists the spaces of a site
- **THEN** the system responds with HTTP 200 and all the spaces of that site, each with its parent, depth, category, position and weight, in tree order, starting with the root

#### Scenario: Site without spaces
- **WHEN** a caller lists the spaces of a site that was just created
- **THEN** the system responds with HTTP 200 and only the root space

#### Scenario: Read a space
- **WHEN** a caller with permission to read spaces requests a space of a visible site
- **THEN** the system responds with HTTP 200 and the space details

#### Scenario: Read a space of another organization
- **WHEN** a caller requests a space that belongs to another organization
- **THEN** the system responds with HTTP 404, the same response as for a space that does not exist

#### Scenario: Siblings ordered by weight
- **WHEN** a building has floor "Piso 2" and floor "Piso 1" of the category Nivel and common area "Terraza" of the category Común, and the organization changed the weight of Común to 2
- **THEN** the list shows under the building "Terraza", then "Piso 1", then "Piso 2"

#### Scenario: Position inside the category
- **WHEN** a car park has floors "Primer subsuelo" with position 1, "Segundo subsuelo" with position 2 and "Azotea" without position, all of the category Nivel
- **THEN** the list shows "Primer subsuelo", then "Segundo subsuelo", then "Azotea"

#### Scenario: New weight of a category
- **WHEN** the organization changes the weight of a category
- **THEN** the next list of spaces orders the spaces of that category with the new weight, without modifying them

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

### Requirement: Space permissions and site scope
The system SHALL require the spaces read permission to list and read spaces and the spaces manage permission to create, modify and delete them, SHALL apply a site-scoped permission only to the spaces of that site, and SHALL apply a space-scoped permission only to that space and its descendants.

#### Scenario: Read without permission
- **WHEN** an authenticated caller with an active organization and without the spaces read permission lists the spaces of a site
- **THEN** the system responds with HTTP 403 and a problem details document with a stable error code

#### Scenario: Site outside the read scope
- **WHEN** a caller whose spaces read permission has the scope of site A lists or reads spaces of site B
- **THEN** the system responds with HTTP 404, the same response as for a site or space that does not exist

#### Scenario: Visible site outside the manage scope
- **WHEN** a caller who can read the spaces of a site but cannot manage them creates, modifies or deletes a space of that site
- **THEN** the system responds with HTTP 403 and nothing changes

#### Scenario: Space-scoped reader lists the spaces of its site
- **WHEN** a caller whose only spaces read permission has the scope of building A lists the spaces of the site
- **THEN** the system responds with HTTP 200 and only building A and its descendants, in tree order

#### Scenario: Space-scoped manager works inside its subtree
- **WHEN** an administrator whose only assignment has the scope of building A creates a floor under building A, renames building A or deletes a floor of building A
- **THEN** the system responds with HTTP 201, 200 and 204 respectively

#### Scenario: Space-scoped manager with a parent outside its subtree
- **WHEN** an administrator whose only assignment has the scope of building A creates a space whose parent is the root of the site or building B
- **THEN** the system responds with HTTP 400, the same response as for a parent that does not exist, and nothing changes

#### Scenario: Space-scoped manager creates a root
- **WHEN** an administrator whose only assignment has the scope of a space of site A creates a root space in site A or in site B
- **THEN** the system responds with HTTP 403 for site A, which it can see, and HTTP 404 for site B, and nothing changes

#### Scenario: Anonymous caller
- **WHEN** a caller without an access token lists spaces
- **THEN** the system responds with HTTP 401

### Requirement: Space isolation between organizations
The system SHALL store every space with the organization of its site and SHALL NOT read or write spaces outside the active organization, even if the application omits a filter.

#### Scenario: Direct query without a filter
- **WHEN** the application role queries the spaces table without a filter while organization A is active
- **THEN** only spaces of organization A are returned

#### Scenario: Write with another organization
- **WHEN** the application role tries to insert or update a space with the identifier of an organization other than the active one
- **THEN** the database rejects the operation

### Requirement: Reservation settings of a common space
The system SHALL let callers with permission to manage spaces mark a common space as requiring reservation, with the scope guests or everyone and its time rules: by hours or days, a maximum of 1 to 24 hours or 1 to 30 days and, by hours, a schedule in whole hours that may cross midnight; SHALL let them clear it, and SHALL reject it for a space that is not common or with invalid rules.

#### Scenario: Party room for everyone
- **WHEN** an administrator marks the party room, a common space, as requiring reservation for everyone
- **THEN** the space shows that it requires reservation with the scope everyone

#### Scenario: Space that is not common
- **WHEN** an administrator marks unit 5B as requiring reservation
- **THEN** the system responds with HTTP 400 and nothing changes

#### Scenario: Stop requiring reservation
- **WHEN** an administrator clears the reservation requirement of a space with approved reservations
- **THEN** the space no longer requires reservation and the approved reservations keep their access until they end

#### Scenario: Time rules
- **WHEN** an administrator sets the party room by hours, with a maximum of 8, from 10:00 to 02:00
- **THEN** the space shows those rules

#### Scenario: Invalid rules
- **WHEN** an administrator sets a maximum of 30 hours, or a schedule by hours without its end
- **THEN** the system responds with HTTP 400 and nothing changes

### Requirement: Space category and position
Every space other than the root SHALL have a tree category of its organization and MAY have a position from 1 to 99; the root SHALL have neither. Omitted on creation, the category SHALL be the default of the type; omitted on modification, it SHALL be kept, also if the type changes. The position SHALL be replaced on every modification. A space SHALL report as its weight the weight of its category, and 0 for the root.

#### Scenario: Default category of the type
- **WHEN** a caller creates a space of the floor type without a category
- **THEN** the system responds with HTTP 201, the category Nivel, weight 4 and no position

#### Scenario: Explicit category and position
- **WHEN** a caller creates a space of the building type with the category Acceso and position 2
- **THEN** the system responds with HTTP 201, that category, weight 1 and position 2

#### Scenario: Category kept when the type changes
- **WHEN** a caller changes the type of a space of the category Sector to unit and sends no category
- **THEN** the space keeps the category Sector

#### Scenario: Category of another organization or that does not exist
- **WHEN** a caller creates or modifies a space with a category of another organization or that does not exist
- **THEN** the system responds with HTTP 400, the same response in both cases, with a problem details document that lists the category field, and nothing changes

#### Scenario: Position out of range
- **WHEN** a caller creates or modifies a space with a position below 1 or above 99
- **THEN** the system responds with HTTP 400, a problem details document that lists the position field, and nothing changes

#### Scenario: Root without category
- **WHEN** a caller modifies the root of a site with a category or a position
- **THEN** the system responds with HTTP 400, a problem details document that lists that field, and the root keeps weight 0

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
