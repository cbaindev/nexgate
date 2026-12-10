## ADDED Requirements

### Requirement: Access point category and position
Every access point SHALL have a tree category of its organization and MAY have a position from 1 to 99, which order it among the spaces and access points under the same space. Omitted on creation, the category SHALL be the default of its type; omitted on modification, it SHALL be kept, also if the type changes. The position SHALL be replaced on every modification. An access point SHALL report as its weight the weight of its category.

#### Scenario: Default category of an elevator
- **WHEN** a caller creates an access point of the elevator type without a category
- **THEN** the system responds with HTTP 201, the category Circulación and weight 2

#### Scenario: Explicit category of an access point
- **WHEN** a caller modifies an access point and sets a category created by the organization with weight 7
- **THEN** the system responds with HTTP 200, that category and weight 7

#### Scenario: Invalid category or position
- **WHEN** a caller creates or modifies an access point with a category of another organization or that does not exist, or with a position below 1 or above 99
- **THEN** the system responds with HTTP 400, a problem details document that lists the invalid field, and nothing changes

## MODIFIED Requirements

### Requirement: Access point listing, details, modification and deletion
The system SHALL list the access points of a site ordered by the weight of their category, then by position with access points without position last, then by name, return a single access point, allow changing all of its attributes with the rules of creation except its site, and allow deleting it only when no grant has it as target and no device controls it.

#### Scenario: List the access points of a site
- **WHEN** a caller with permission to read spaces lists the access points of a site
- **THEN** the system responds with HTTP 200 and only the access points of that site, each with its category, position and weight, ordered by weight, position and name

#### Scenario: Modify an access point
- **WHEN** a caller with permission to manage spaces changes the name, type, target space, origin space, fail mode, category or position of an access point
- **THEN** the system responds with HTTP 200 and the updated access point

#### Scenario: Delete an access point
- **WHEN** a caller with permission to manage spaces deletes an access point that no grant has as target and no device controls
- **THEN** the system responds with HTTP 204 and the access point no longer exists

#### Scenario: Delete an access point targeted by a grant
- **WHEN** a caller deletes an access point that is the target of a grant, ended or not
- **THEN** the system responds with HTTP 409, a problem details document with a stable error code, and the access point is kept

#### Scenario: Delete an access point controlled by a device
- **WHEN** a caller deletes an access point that is assigned to a device
- **THEN** the system responds with HTTP 409, a problem details document with a stable error code, and the access point is kept

#### Scenario: Read an access point of another organization
- **WHEN** a caller requests, modifies or deletes an access point that belongs to another organization
- **THEN** the system responds with HTTP 404, the same response as for an access point that does not exist, and nothing changes

## REMOVED Requirements

### Requirement: Access point weight
**Reason**: Replaced by "Access point category and position" (D-50). The weight comes from the tree category of the access point, configurable by organization.
**Migration**: Clients send `categoryId` and `position` instead of `weight`; `weight` stays in responses as the weight of the category. Existing access points get the default category of their type and no position.
