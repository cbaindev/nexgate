## ADDED Requirements

### Requirement: Space weight
Every space SHALL have a weight that orders it among its siblings: always 0 for the root, and from 1 to 99 for any other space. Omitted on creation, it SHALL be the default of the type (building and lot 3, floor and parking 4, unit and common area 5, zone 6); omitted on modification, the current weight SHALL be kept, also if the type changes.

#### Scenario: Root weight
- **WHEN** a caller creates a site
- **THEN** its root space has weight 0

#### Scenario: Default weight of the type
- **WHEN** a caller creates a space of the floor type without a weight
- **THEN** the system responds with HTTP 201 and weight 4

#### Scenario: Explicit weight
- **WHEN** a caller creates a space of the building type with weight 1
- **THEN** the system responds with HTTP 201 and weight 1

#### Scenario: Weight kept when the type changes
- **WHEN** a caller changes the type of a space with weight 7 and sends no weight
- **THEN** the space keeps weight 7

#### Scenario: Weight out of range
- **WHEN** a caller creates or modifies a space other than the root with a weight below 1 or above 99, or modifies the root with a weight other than 0
- **THEN** the system responds with HTTP 400, a problem details document that lists the weight field, and nothing changes

## MODIFIED Requirements

### Requirement: Space listing and details
The system SHALL list the spaces of a site of the active organization in tree order, where every space appears after its parent and siblings are ordered by weight and then by name, and SHALL return the details of a single space, with its weight.

#### Scenario: List the spaces of a site
- **WHEN** a caller with permission to read spaces lists the spaces of a site
- **THEN** the system responds with HTTP 200 and all the spaces of that site, each with its parent, depth and weight, in tree order, starting with the root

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
- **WHEN** a building has floor "Piso 2" with weight 4, common area "Terraza" with weight 2 and floor "Piso 1" with weight 4
- **THEN** the list shows under the building "Terraza", then "Piso 1", then "Piso 2"
