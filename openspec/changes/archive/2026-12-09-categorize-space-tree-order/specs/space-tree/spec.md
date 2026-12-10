## ADDED Requirements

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

## MODIFIED Requirements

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

## REMOVED Requirements

### Requirement: Space weight
**Reason**: Replaced by "Space category and position" (D-50). The weight of each space is no longer stored: it comes from its tree category, configurable by organization.
**Migration**: Clients send `categoryId` and `position` instead of `weight`; `weight` stays in responses as the weight of the category. Existing spaces get the default category of their type and no position.
